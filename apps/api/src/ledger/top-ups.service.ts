import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { asPiasters, type CurrentUser, type StartTopUp } from '@ma3afer/shared';
import { Prisma } from '../generated/prisma/client';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { requireVerifiedPhone } from '../phone-verification/require-verified-phone';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from './ledger.service';
import { verifyPaymobWebhook } from './paymob-webhook';
import { PaymobClient } from './paymob.client';
import { walletTopUp } from './wallet-top-up';

@Injectable()
export class TopUpsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly paymob: PaymobClient,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  async start(user: CurrentUser, input: StartTopUp) {
    const phone = await this.prisma.$transaction((tx) =>
      requireVerifiedPhone(tx, user.id),
    );
    const id = randomUUID();
    const createdAt = this.clock.now();
    // Never hold a database connection over checkout creation. The browser
    // receives the payment link only after the signed order binding commits.
    const { expiration, ...checkout } = await this.paymob.checkout({
      ...input,
      id,
      phone,
      email: user.email,
      name: user.displayName,
    });
    const expiresAt = new Date(createdAt.getTime() + expiration * 1000);
    const topUp = await this.prisma.$transaction(async (tx) => {
      await requireVerifiedPhone(tx, user.id);
      return tx.topUp.create({
        data: {
          ...input,
          ...checkout,
          id,
          userId: user.id,
          createdAt,
          expiresAt,
        },
      });
    });
    return walletTopUp(topUp, this.clock.now());
  }

  async process(body: unknown, hmac: string) {
    const payment = verifyPaymobWebhook(body, hmac);
    const paymobOrderId = String(payment.order.id);
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM top_ups WHERE paymob_order_id = ${paymobOrderId} FOR UPDATE`;
        const topUp = await tx.topUp.findUnique({ where: { paymobOrderId } });
        if (
          !topUp ||
          payment.amount_cents !== topUp.amountPiasters ||
          payment.currency !== 'EGP' ||
          payment.integration_id !== topUp.integrationId ||
          (payment.order.merchant_order_id != null &&
            payment.order.merchant_order_id !== topUp.id)
        ) {
          throw new BadRequestException();
        }
        if (topUp.status !== 'PENDING') return;
        const where = { id: topUp.id };
        if (topUp.expiresAt <= this.clock.now()) {
          await tx.topUp.update({
            where,
            data: { status: 'EXPIRED', checkoutUrl: null },
          });
          return;
        }
        if (
          payment.pending ||
          payment.is_voided ||
          payment.is_refunded ||
          payment.is_auth ||
          payment.is_capture ||
          payment.has_parent_transaction
        )
          return;
        const paymobTransactionId = String(payment.id);
        if (!payment.success || payment.error_occured) {
          await tx.topUp.update({
            where,
            data: { status: 'FAILED', checkoutUrl: null, paymobTransactionId },
          });
          return;
        }
        if (!payment.is_standalone_payment) return;
        const receipt = await this.ledger.postInTransaction(
          tx,
          'شحن المحفظة عبر باي موب',
          [
            {
              kind: 'STUDENT_WALLET',
              userId: topUp.userId,
              amountPiasters: asPiasters(topUp.amountPiasters),
            },
            {
              kind: 'PAYMOB_CLEARING',
              amountPiasters: asPiasters(-topUp.amountPiasters),
            },
          ],
        );
        await tx.topUp.update({
          where,
          data: {
            status: 'PAID',
            checkoutUrl: null,
            paymobTransactionId,
            transactionId: receipt.id,
          },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Paymob transaction already recorded');
      }
      throw error;
    }
  }
}
