import { asPiasters } from '@ma3afer/shared';
import type { LedgerService } from '../../src/ledger/ledger.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

// Simulate a legacy receipt that differs from the immutable posting by one piaster.
export async function damagedPurchase(
  prisma: PrismaService,
  ledger: LedgerService,
  studentId: string,
  teacherId: string,
  lectureId: string,
) {
  const sale = await ledger.post('العجلة', [
    {
      kind: 'STUDENT_WALLET',
      userId: studentId,
      amountPiasters: asPiasters(-3005),
    },
    {
      kind: 'TEACHER_PENDING',
      userId: teacherId,
      amountPiasters: asPiasters(2704),
    },
    { kind: 'PLATFORM_REVENUE', amountPiasters: asPiasters(301) },
  ]);
  return prisma.purchase.create({
    data: {
      teacher: { connect: { id: teacherId } },
      transaction: { connect: { id: sale.id } },
      pricePiasters: 3005,
      commissionRateBps: 1000,
      commissionPiasters: 300,
      earningPiasters: 2705,
      entitlement: {
        create: {
          studentId,
          lectureId,
          expiresAt: new Date(Date.now() + 7 * 86_400_000),
        },
      },
    },
  });
}
