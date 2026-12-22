import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  isEligiblePayoutAmount,
  asPiasters,
  PLATFORM_SETTING_DEFAULT_ID,
  type SubmitPayout,
  type PayoutRequest,
  type PayoutDecision,
  type PayoutDecisionReceipt,
  type PayoutPaymentReceipt,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import type { PayoutRequest as PayoutRow } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { notifyPayout } from '../notifications/notify';
import { lockTeacherEarnings, spendableEarnings } from './spendable-earnings';
import { LedgerService } from './ledger.service';

export const payoutMinimumQuery = {
  where: { id: PLATFORM_SETTING_DEFAULT_ID },
  select: { minimumPayoutPiasters: true },
} as const;

export function payoutReceipt({
  id,
  amountPiasters,
  method,
  submittedAt,
  status,
}: PayoutRow): PayoutRequest {
  return {
    id,
    amountPiasters,
    method,
    submittedAt: submittedAt.toISOString(),
    status,
  };
}

@Injectable()
export class PayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  async queue<T extends 'REQUESTED' | 'APPROVED'>(status: T) {
    const rows = await this.prisma.payoutRequest.findMany({
      where: { status },
      include: { teacher: { select: { displayName: true } } },
      orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => ({
      ...payoutReceipt(row),
      status,
      teacherId: row.teacherId,
      teacherName: row.teacher.displayName,
    }));
  }

  decide(
    id: string,
    reviewedById: string,
    status: PayoutDecision,
  ): Promise<PayoutDecisionReceipt> {
    return this.prisma.$transaction(
      async (tx) => {
        // PostgreSQL rechecks REQUESTED after a concurrent reviewer commits.
        const { count } = await tx.payoutRequest.updateMany({
          where: { id, status: 'REQUESTED' },
          data: { status, reviewedById, reviewedAt: this.clock.now() },
        });
        const row = await tx.payoutRequest.findUnique({ where: { id } });
        if (!row) throw new NotFoundException();
        const decision = row.status === 'PAID' ? 'APPROVED' : row.status;
        if (
          decision !== status ||
          row.reviewedById !== reviewedById ||
          !row.reviewedAt
        ) {
          throw new ConflictException('تمت مراجعة طلب السحب بالفعل.');
        }
        if (count) {
          await notifyPayout(tx, row.teacherId, row.id, status);
        }
        return {
          id: row.id,
          status,
          reviewedById,
          reviewedAt: row.reviewedAt.toISOString(),
        };
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }

  recordPayment(
    id: string,
    paidById: string,
    paymentReference: string,
  ): Promise<PayoutPaymentReceipt> {
    return this.prisma.$transaction(
      async (tx) => {
        const request = await tx.payoutRequest.findUnique({
          where: { id },
          select: { teacherId: true },
        });
        if (!request) throw new NotFoundException();
        // Serialize with reservations and Content Code charges before reading status.
        const { teacherId } = request;
        await lockTeacherEarnings(tx, teacherId);
        const row = await tx.payoutRequest.findUniqueOrThrow({ where: { id } });
        let paidAt = row.paidAt;
        if (row.status === 'APPROVED') {
          const transaction = await this.ledger.postInTransaction(
            tx,
            'سحب أرباح المعلم',
            [
              {
                kind: 'TEACHER_AVAILABLE',
                userId: teacherId,
                amountPiasters: asPiasters(-row.amountPiasters),
              },
              {
                kind: 'PAYOUT_CLEARING',
                amountPiasters: asPiasters(row.amountPiasters),
              },
            ],
          );
          paidAt = this.clock.now();
          await tx.payoutRequest.update({
            where: { id, status: 'APPROVED' },
            data: {
              status: 'PAID',
              paidById,
              paidAt,
              paymentReference,
              transactionId: transaction.id,
            },
          });
          await notifyPayout(tx, teacherId, row.id, 'PAID');
        } else if (
          row.status !== 'PAID' ||
          !paidAt ||
          row.paidById !== paidById ||
          row.paymentReference !== paymentReference
        ) {
          throw new ConflictException('طلب السحب غير متاح لتسجيل التحويل.');
        }
        return {
          ...payoutReceipt(row),
          status: 'PAID',
          paidById,
          paidAt: paidAt.toISOString(),
        };
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }

  minimum() {
    return this.prisma.platformSetting.findUniqueOrThrow(payoutMinimumQuery);
  }

  setMinimum(minimumPayoutPiasters: number) {
    return this.prisma.platformSetting.update({
      ...payoutMinimumQuery,
      data: { minimumPayoutPiasters },
    });
  }

  async submit(teacherId: string, input: SubmitPayout): Promise<PayoutRequest> {
    if (input.teacherId !== teacherId) throw new ForbiddenException();
    const {
      requestId,
      amountPiasters,
      method,
      minimumPayoutPiasters,
      spendablePiasters,
    } = input;
    return this.prisma.$transaction(
      async (tx) => {
        await lockTeacherEarnings(tx, teacherId);
        const previous = await tx.payoutRequest.findUnique({
          where: { teacherId_requestId: { teacherId, requestId } },
        });
        if (previous) {
          if (
            previous.amountPiasters !== amountPiasters ||
            previous.method !== method ||
            previous.minimumPayoutPiasters !== minimumPayoutPiasters ||
            previous.spendablePiasters !== BigInt(spendablePiasters)
          ) {
            throw new ConflictException('استُخدم رقم الطلب لسحب آخر.');
          }
          return payoutReceipt(previous);
        }
        const [settings] = await tx.$queryRaw<{ minimum: number | null }[]>`
          SELECT minimum_payout_piasters AS minimum FROM platform_settings
          WHERE id = ${PLATFORM_SETTING_DEFAULT_ID} FOR SHARE
        `;
        const balance = await spendableEarnings(tx, teacherId);
        if (
          settings.minimum !== minimumPayoutPiasters ||
          balance.spendablePiasters !== spendablePiasters ||
          !isEligiblePayoutAmount(input)
        ) {
          throw new ConflictException(
            'راجع الحد الأدنى والأرباح المتاحة قبل طلب السحب.',
          );
        }
        const row = await tx.payoutRequest.create({
          data: {
            teacherId,
            requestId,
            amountPiasters,
            method,
            minimumPayoutPiasters,
            spendablePiasters,
            submittedAt: this.clock.now(),
          },
        });
        return payoutReceipt(row);
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }
}
