import { Inject, Injectable } from '@nestjs/common';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import type { Notification } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EmailClient, EmailNotSentError } from './email.client';

type Delivery = Pick<
  Notification,
  'id' | 'messageAr' | 'linkLabelAr' | 'href' | 'emailProviderId'
> & { email: string; firstAttempt: boolean };

@Injectable()
export class NotificationEmails {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailClient,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  async run(asOf: Date) {
    let failure: Error | undefined;
    for (let i = 0; i < 50; i++) {
      const [notice] = await this.claim(asOf);
      if (!notice) break;
      try {
        await this.deliver(notice);
      } catch (error) {
        // A definite rejection on the first attempt leaves no ambiguous
        // request. A prior timeout, however, must keep its original deadline.
        if (notice.firstAttempt && error instanceof EmailNotSentError) {
          await this.prisma.notification.update({
            where: { id: notice.id },
            data: { emailRetryUntil: null },
          });
        }
        // Allow other recipients to progress before requesting a pg-boss retry.
        failure ??= new Error('Notification email delivery failed', {
          cause: error,
        });
      }
    }
    if (failure) throw failure;
  }

  private async deliver(notice: Delivery) {
    const previous = notice.emailProviderId;
    const where = { id: notice.id };
    if (previous) {
      const status = await this.email.status(previous);
      if (status === 'pending') return;
      if (status === 'complete') {
        await this.prisma.notification.update({
          where,
          data: { emailDueAt: null, emailRetryUntil: null },
        });
        return;
      }
    }

    // Start the safety window only for a send. Status lookups can continue
    // beyond Resend's 24-hour key lifetime without risking a duplicate.
    if (notice.firstAttempt) {
      await this.prisma.notification.update({
        where,
        data: { emailRetryUntil: new Date(Date.now() + 23 * 3600000) },
      });
    }

    // Rotate the key only when the provider confirms a prior send failed.
    const emailProviderId = await this.email.send({
      to: notice.email,
      idempotencyKey: previous ? notice.id + '/' + previous : notice.id,
      text: [
        notice.messageAr,
        '',
        notice.linkLabelAr,
        this.config.webBaseUrl + notice.href,
      ].join('\n'),
    });
    await this.prisma.notification.update({
      where,
      data: { emailProviderId, emailRetryUntil: null },
    });
  }

  private claim(asOf: Date) {
    // Lease one committed row without holding a connection over HTTP. A
    // crashed worker leaves it eligible for retry with the same provider key.
    // Only Google OAuth sign-in persists a verified AuthIdentity email.
    return this.prisma.$queryRaw<Delivery[]>`
      WITH due AS (
        SELECT n.id, a.email, n.email_retry_until IS NULL AS first_attempt
        FROM notifications n
        JOIN auth_identities a ON a.user_id = n.user_id
        WHERE n.email_due_at <= ${asOf}
          AND (n.email_retry_until IS NULL OR n.email_retry_until > GREATEST(now(), ${asOf}::timestamptz))
          AND a.provider = 'GOOGLE' AND a.email IS NOT NULL AND a.email <> ''
        ORDER BY n.email_due_at, n.id, a.updated_at DESC
        LIMIT 1 FOR UPDATE OF n SKIP LOCKED
      )
      UPDATE notifications n SET
        email_due_at = GREATEST(now(), ${asOf}::timestamptz) + interval '1 minute'
      FROM due WHERE n.id = due.id
      RETURNING n.id, n.message_ar AS "messageAr", n.href, n.link_label_ar AS "linkLabelAr",
                n.email_provider_id AS "emailProviderId", due.email, due.first_attempt AS "firstAttempt"
    `;
  }
}
