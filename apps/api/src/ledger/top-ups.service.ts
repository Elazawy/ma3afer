import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { asPiasters, type CurrentUser, type StartTopUp } from '@ma3afer/shared';
import { Prisma } from '../generated/prisma/client';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { requireVerifiedPhone } from '../phone-verification/require-verified-phone';
import { notifyWalletTopUp } from '../notifications/notify';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from './ledger.service';
import { verifyPaymobWebhook } from './paymob-webhook';
import { PaymobClient } from './paymob.client';
import { paymentWindowClosed, walletTopUp } from './wallet-top-up';

@Injectable()
export class TopUpsService {
  private readonly logger = new Logger(TopUpsService.name);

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
    // Never hold a database connection over checkout creation. The browser
    // receives the payment link only after the signed order binding commits.
    const { expiration, ...checkout } = await this.paymob.checkout({
      ...input,
      id,
      phone,
      email: user.email,
      name: user.displayName,
    });
    const createdAt = this.clock.now();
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
    const receivedAt = this.clock.now();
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
        if (topUp.status === 'PAID') return;
        const where = { id: topUp.id };
        if (
          topUp.status === 'EXPIRED' ||
          paymentWindowClosed(topUp, receivedAt)
        ) {
          // A transaction's signed created_at may predate kiosk settlement.
          // Flag late successes for reconciliation without reviving expired funds.
          if (payment.outcome === 'PAID')
            this.logger.warn('Late Paymob success for Top-Up ' + topUp.id);
          if (topUp.status === 'PENDING')
            await tx.topUp.update({
              where,
              data: { status: 'EXPIRED', checkoutUrl: null },
            });
          return;
        }
        if (!payment.outcome) return;
        // A retry in hosted checkout can have a new transaction ID. A final
        // failure cannot turn into a success for the same attempt.
        const paymobTransactionId = String(payment.id);
        const attempt = await tx.paymobAttempt.findUnique({
          where: { transactionId: paymobTransactionId },
        });
        if (attempt?.topUpId === topUp.id) return;
        if (attempt)
          throw new ConflictException('Paymob transaction already recorded');
        await tx.paymobAttempt.create({
          data: { transactionId: paymobTransactionId, topUpId: topUp.id },
        });
        if (payment.outcome === 'FAILED') {
          await tx.topUp.update({
            where,
            data: { status: 'FAILED', checkoutUrl: null, paymobTransactionId },
          });
          return;
        }
        const amount = asPiasters(topUp.amountPiasters);
        const receipt = await this.ledger.postInTransaction(
          tx,
          'شحن المحفظة عبر باي موب',
          [
            {
              kind: 'STUDENT_WALLET',
              userId: topUp.userId,
              amountPiasters: amount,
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
        await notifyWalletTopUp(tx, topUp.userId, receipt.id, amount);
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
