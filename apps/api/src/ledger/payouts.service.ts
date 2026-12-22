import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  isEligiblePayoutAmount,
  PLATFORM_SETTING_DEFAULT_ID,
  type SubmitPayout,
  type PayoutRequest,
  type PendingPayout,
  type PayoutDecision,
  type PayoutDecisionReceipt,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import type { PayoutRequest as PayoutRow } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { notifyPayoutDecision } from '../notifications/notify';
import { lockTeacherEarnings, spendableEarnings } from './spendable-earnings';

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
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  async pending(): Promise<PendingPayout[]> {
    const rows = await this.prisma.payoutRequest.findMany({
      where: { status: 'REQUESTED' },
      include: { teacher: { select: { displayName: true } } },
      orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => ({
      ...payoutReceipt(row),
      status: 'REQUESTED',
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
        if (
          row.status !== status ||
          row.reviewedById !== reviewedById ||
          !row.reviewedAt
        ) {
          throw new ConflictException('تمت مراجعة طلب السحب بالفعل.');
        }
        if (count) {
          await notifyPayoutDecision(tx, row.teacherId, row.id, status);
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
