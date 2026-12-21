import { Injectable } from '@nestjs/common';
import { notificationMessagesAr } from '../i18n/notifications.ar';

export interface EmailMessage {
  to: string;
  text: string;
  idempotencyKey: string;
}

// No request was sent or the provider explicitly refused it.
export class EmailNotSentError extends Error {}

@Injectable()
export class EmailClient {
  async status(id: string): Promise<'pending' | 'failed' | 'complete'> {
    const token = process.env.RESEND_API_KEY?.trim();
    if (!token) throw new Error('Missing notification email configuration');
    const response = await fetch(
      'https://api.resend.com/emails/' + encodeURIComponent(id),
      {
        headers: { Authorization: 'Bearer ' + token },
        signal: AbortSignal.timeout(7000),
      },
    );
    if (!response.ok)
      throw new Error('Email lookup failed with status ' + response.status);
    const { last_event } = (await response.json()) as { last_event?: string };
    if (last_event === 'failed') return 'failed';
    // Never resubmit delayed mail, hard bounces, complaints or suppressions.
    if (
      last_event &&
      [
        'delivered',
        'opened',
        'clicked',
        'bounced',
        'complained',
        'suppressed',
        'canceled',
      ].includes(last_event)
    )
      return 'complete';
    return 'pending';
  }

  async send({ to, text, idempotencyKey }: EmailMessage): Promise<string> {
    const token = process.env.RESEND_API_KEY?.trim();
    const from = process.env.NOTIFICATION_EMAIL_FROM?.trim();
    if (!token || !from)
      throw new EmailNotSentError('Missing notification email configuration');

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      signal: AbortSignal.timeout(7000),
      body: JSON.stringify({
        from,
        to: [to],
        subject: notificationMessagesAr.subject,
        text,
      }),
    });
    if (
      response.status >= 400 &&
      response.status < 500 &&
      response.status !== 409
    )
      throw new EmailNotSentError(
        'Email rejected with status ' + response.status,
      );
    if (!response.ok)
      throw new Error('Email rejected with status ' + response.status);
    const result = (await response.json()) as { id?: string };
    if (!result.id) throw new Error('Missing email delivery ID');
    return result.id;
  }
}
