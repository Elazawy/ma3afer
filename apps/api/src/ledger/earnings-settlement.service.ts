import { asPiasters, PLATFORM_SETTING_DEFAULT_ID } from '@ma3afer/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from './ledger.service';

type PendingEarning = {
  id: string;
  teacherId: string;
  earningPiasters: number;
};

@Injectable()
export class EarningsSettlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  async run(asOf: Date) {
    // Advance past a failed transfer for this run only. Report the failure
    // to pg-boss after other Teachers have had a chance to settle.
    let afterId: string | undefined;
    let firstFailure: Error | undefined;
    while (true) {
      let claimedId: string | undefined;
      try {
        await this.prisma.$transaction(async (tx) => {
          const [purchase] = await this.lockNext(tx, asOf, afterId);
          if (!purchase) return;
          claimedId = purchase.id;
          await this.transfer(tx, purchase);
        });
      } catch (error) {
        if (!claimedId) throw error;
        firstFailure ??= new Error(`Failed to settle Purchase ${claimedId}`, {
          cause: error,
        });
      }
      if (!claimedId) break;
      afterId = claimedId;
    }
    if (firstFailure) throw firstFailure;
  }

  private lockNext(tx: Prisma.TransactionClient, asOf: Date, afterId?: string) {
    return tx.$queryRaw<PendingEarning[]>`
      SELECT p.id, p.teacher_id AS "teacherId", p.earning_piasters AS "earningPiasters"
      FROM purchases p
      JOIN ledger_transactions t ON t.id = p.transaction_id
      JOIN entitlements access ON access.id = p.entitlement_id
      JOIN ledger_accounts pending ON pending.user_id = p.teacher_id AND pending.kind = 'TEACHER_PENDING'
      JOIN ledger_entries credit ON credit.transaction_id = t.id AND credit.account_id = pending.id
      CROSS JOIN platform_settings settings
      WHERE settings.id = ${PLATFORM_SETTING_DEFAULT_ID}
        AND p.status = 'COMPLETED' AND p.earning_piasters > 0
        AND access.revoked_at IS NULL AND credit.amount_piasters = p.earning_piasters
        AND p.settlement_transaction_id IS NULL
        ${afterId ? Prisma.sql`AND p.id > ${afterId}::uuid` : Prisma.empty}
        AND t.posted_at <= ${asOf}::timestamptz - settings.earning_hold_days * interval '24 hours'
      ORDER BY p.id
      LIMIT 1 FOR UPDATE OF p, access SKIP LOCKED
    `;
  }

  private async transfer(
    tx: Prisma.TransactionClient,
    purchase: PendingEarning,
  ) {
    const { teacherId, earningPiasters } = purchase;
    const settlement = await this.ledger.postInTransaction(
      tx,
      'إتاحة أرباح المعلم',
      [
        {
          kind: 'TEACHER_PENDING',
          userId: teacherId,
          amountPiasters: asPiasters(-earningPiasters),
        },
        {
          kind: 'TEACHER_AVAILABLE',
          userId: teacherId,
          amountPiasters: asPiasters(earningPiasters),
        },
      ],
    );
    await tx.purchase.update({
      where: { id: purchase.id },
      data: { settlementTransactionId: settlement.id },
    });
  }
}
