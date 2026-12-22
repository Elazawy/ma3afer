import { asPiasters, type TeacherEarnings } from '@ma3afer/shared';
import type { Prisma } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { spendableEarnings } from './spendable-earnings';
import { payoutMinimumQuery, payoutReceipt } from './payouts.service';

export async function teacherEarnings(
  prisma: PrismaService,
  teacherId: string,
): Promise<TeacherEarnings> {
  const course = { select: { title: true } } as const;
  // Sales and balances must agree even if a Purchase settles during this read.
  return prisma.$transaction(
    async (tx) => {
      const sum = (
        kind: 'TEACHER_PENDING' | 'TEACHER_AVAILABLE',
        where: Prisma.LedgerEntryWhereInput = {},
      ) =>
        tx.ledgerEntry.aggregate({
          where: { ...where, account: { userId: teacherId, kind } },
          _sum: { amountPiasters: true },
        });

      const purchases = await tx.purchase.findMany({
        where: { teacherId },
        orderBy: [{ transaction: { postedAt: 'desc' } }, { id: 'desc' }],
        select: {
          id: true,
          status: true,
          pricePiasters: true,
          commissionRateBps: true,
          commissionPiasters: true,
          earningPiasters: true,
          transaction: { select: { postedAt: true, descriptionAr: true } },
          entitlement: {
            select: {
              lecture: {
                select: { id: true, section: { select: { course } } },
              },
              package: { select: { id: true, course } },
            },
          },
        },
      });
      const pending = await sum('TEACHER_PENDING');
      const payouts = await sum('TEACHER_AVAILABLE', {
        amountPiasters: { lt: 0 },
        transaction: {
          // Only count debits paid entirely to Payout Clearing, including grouped transfers.
          entries: {
            every: {
              OR: [
                {
                  account: { kind: 'TEACHER_AVAILABLE' },
                  amountPiasters: { lt: 0 },
                },
                {
                  account: { kind: 'PAYOUT_CLEARING' },
                  amountPiasters: { gt: 0 },
                },
              ],
            },
          },
        },
      });
      const batches = await sum('TEACHER_AVAILABLE', {
        amountPiasters: { lt: 0 },
        transaction: { contentCodeBatch: { teacherId } },
      });
      const requests = await tx.payoutRequest.findMany({
        where: { teacherId },
        orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
      });
      const minimum =
        await tx.platformSetting.findUniqueOrThrow(payoutMinimumQuery);
      return {
        ...minimum,
        pendingPiasters: asPiasters(pending._sum.amountPiasters ?? 0),
        ...(await spendableEarnings(tx, teacherId)),
        payoutRequests: requests.map(payoutReceipt),
        withdrawnPiasters: asPiasters(-(payouts._sum.amountPiasters ?? 0)),
        batchDeductionsPiasters: asPiasters(
          -(batches._sum.amountPiasters ?? 0),
        ),
        sales: purchases.map(({ transaction, entitlement, ...sale }) => ({
          ...sale,
          postedAt: transaction.postedAt.toISOString(),
          title: transaction.descriptionAr,
          targetType: entitlement.package ? 'PACKAGE' : 'LECTURE',
          targetId: entitlement.package?.id ?? entitlement.lecture!.id,
          courseTitle:
            entitlement.package?.course.title ??
            entitlement.lecture!.section.course.title,
        })),
      };
    },
    { isolationLevel: 'RepeatableRead' },
  );
}
