import { asPiasters } from '@ma3afer/shared';
import type { Prisma } from '../generated/prisma/client';

// Serialize charges and reservations even before an available account exists.
// Writers use ReadCommitted so the next read sees the prior writer's commit.
export async function lockTeacherEarnings(
  tx: Prisma.TransactionClient,
  teacherId: string,
) {
  await tx.$executeRaw`SELECT id FROM users WHERE id=${teacherId}::uuid FOR NO KEY UPDATE`;
}

export async function spendableEarnings(
  tx: Prisma.TransactionClient,
  teacherId: string,
) {
  const available = await tx.ledgerEntry.aggregate({
    where: { account: { kind: 'TEACHER_AVAILABLE', userId: teacherId } },
    _sum: { amountPiasters: true },
  });
  const requested = await tx.payoutRequest.aggregate({
    where: { teacherId, status: { in: ['REQUESTED', 'APPROVED'] } },
    _sum: { amountPiasters: true },
  });
  const availablePiasters = asPiasters(available._sum.amountPiasters ?? 0);
  const requestedPiasters = asPiasters(requested._sum.amountPiasters ?? 0);
  return {
    availablePiasters,
    requestedPiasters,
    spendablePiasters: asPiasters(availablePiasters - requestedPiasters),
  };
}
