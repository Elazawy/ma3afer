import { asPiasters } from '@ma3afer/shared';
import type { Purchase } from '../generated/prisma/client';

export function purchaseEntries(
  studentId: string,
  teacherId: string,
  {
    pricePiasters,
    commissionPiasters,
    earningPiasters,
  }: Pick<Purchase, 'pricePiasters' | 'commissionPiasters' | 'earningPiasters'>,
) {
  const entries = [
    {
      kind: 'STUDENT_WALLET',
      userId: studentId,
      amountPiasters: asPiasters(-pricePiasters),
    },
    {
      kind: 'PLATFORM_REVENUE',
      amountPiasters: asPiasters(commissionPiasters),
    },
    {
      kind: 'TEACHER_PENDING',
      userId: teacherId,
      amountPiasters: asPiasters(earningPiasters),
    },
  ] as const;
  return entries.filter((entry) => entry.amountPiasters !== 0);
}
