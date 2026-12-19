import { asPiasters, type WalletTopUp } from '@ma3afer/shared';
import type { TopUp } from '../generated/prisma/client';

export function walletTopUp(row: TopUp, now: Date): WalletTopUp {
  const expired = row.status === 'PENDING' && row.expiresAt <= now;
  return {
    id: row.id,
    method: row.method,
    status: expired ? 'EXPIRED' : row.status,
    amountPiasters: asPiasters(row.amountPiasters),
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    ...(!expired && row.checkoutUrl && { checkoutUrl: row.checkoutUrl }),
    ...(row.transactionId && { transactionId: row.transactionId }),
  };
}
