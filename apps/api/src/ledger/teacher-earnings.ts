import { asPiasters, type TeacherEarnings } from '@ma3afer/shared';
import type { Prisma } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

export async function teacherEarnings(
  prisma: PrismaService,
  teacherId: string,
): Promise<TeacherEarnings> {
  const sum = (
    kind: 'TEACHER_PENDING' | 'TEACHER_AVAILABLE',
    where: Prisma.LedgerEntryWhereInput = {},
  ) =>
    prisma.ledgerEntry.aggregate({
      where: { ...where, account: { userId: teacherId, kind } },
      _sum: { amountPiasters: true },
    });

  const course = { select: { title: true } } as const;
  // Sales and balances must agree even if a Purchase settles during this read.
  const [purchases, pending, available, payouts, batches] =
    await prisma.$transaction(
      [
        prisma.purchase.findMany({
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
        }),
        sum('TEACHER_PENDING'),
        sum('TEACHER_AVAILABLE'),
        sum('TEACHER_AVAILABLE', {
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
        }),
        sum('TEACHER_AVAILABLE', {
          amountPiasters: { lt: 0 },
          transaction: { contentCodeBatch: { teacherId } },
        }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );

  return {
    pendingPiasters: asPiasters(pending._sum.amountPiasters ?? 0),
    availablePiasters: asPiasters(available._sum.amountPiasters ?? 0),
    withdrawnPiasters: asPiasters(-(payouts._sum.amountPiasters ?? 0)),
    batchDeductionsPiasters: asPiasters(-(batches._sum.amountPiasters ?? 0)),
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
}
