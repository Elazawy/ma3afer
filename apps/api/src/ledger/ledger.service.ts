import { Injectable } from '@nestjs/common';
import { asPiasters, type Piasters, type StudentWallet } from '@ma3afer/shared';
import type { Prisma } from '../generated/prisma/client';
import { requireVerifiedPhone } from '../phone-verification/require-verified-phone';
import { PrismaService } from '../prisma/prisma.service';

type Posting = { amountPiasters: Piasters } & (
  | {
      kind: 'STUDENT_WALLET' | 'TEACHER_PENDING' | 'TEACHER_AVAILABLE';
      userId: string;
    }
  | {
      kind:
        | 'PLATFORM_REVENUE'
        | 'PAYMOB_CLEARING'
        | 'RECHARGE_CODE_LIABILITY'
        | 'PAYOUT_CLEARING';
      userId?: never;
    }
);

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async post(descriptionAr: string, entries: readonly Posting[]) {
    return this.prisma.$transaction((tx) =>
      this.postInTransaction(tx, descriptionAr, entries),
    );
  }

  async postInTransaction(
    tx: Prisma.TransactionClient,
    descriptionAr: string,
    entries: readonly Posting[],
  ) {
    const legs = entries.map(({ kind, userId, amountPiasters }) => ({
      account: { kind, userId: userId?.toLowerCase() ?? null },
      amountPiasters: asPiasters(amountPiasters),
    }));
    const accounts = legs.map((leg) => leg.account);
    for (const account of accounts) {
      if (account.kind === 'STUDENT_WALLET' && account.userId) {
        await requireVerifiedPhone(tx, account.userId);
      }
    }
    await tx.ledgerAccount.createMany({
      data: accounts,
      skipDuplicates: true,
    });
    const resolved = await tx.ledgerAccount.findMany({
      where: { OR: accounts },
    });
    const data = legs.map(({ account, amountPiasters }) => {
      const match = resolved.find(
        (a) => a.kind === account.kind && a.userId === account.userId,
      );
      if (!match) throw new Error('Ledger Account not found');
      return { accountId: match.id, amountPiasters };
    });
    return tx.ledgerTransaction.create({
      data: {
        descriptionAr,
        entryCount: data.length,
        entries: { createMany: { data } },
      },
      select: { id: true, postedAt: true },
    });
  }

  async wallet(
    userId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<StudentWallet> {
    const entries = await tx.ledgerEntry.findMany({
      where: { account: { kind: 'STUDENT_WALLET', userId } },
      select: {
        amountPiasters: true,
        transaction: {
          select: {
            id: true,
            postedAt: true,
            descriptionAr: true,
            rechargeCode: { select: { transactionId: true } },
          },
        },
      },
      orderBy: [
        { transaction: { postedAt: 'desc' } },
        { transactionId: 'desc' },
      ],
    });
    const total = entries.reduce(
      (sum, entry) => sum + BigInt(entry.amountPiasters),
      0n,
    );
    return {
      balancePiasters: asPiasters(Number(total)),
      activity: entries.map(({ transaction, amountPiasters }) => ({
        transactionId: transaction.id,
        postedAt: transaction.postedAt.toISOString(),
        descriptionAr: transaction.descriptionAr,
        ...(transaction.rechargeCode && {
          topUpMethod: 'RECHARGE_CODE' as const,
        }),
        amountPiasters: asPiasters(amountPiasters),
      })),
    };
  }
}
