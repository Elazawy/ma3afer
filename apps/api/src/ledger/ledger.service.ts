import { Injectable } from '@nestjs/common';
import { asPiasters, type StudentWallet } from '@ma3afer/shared';
import { PrismaService } from '../prisma/prisma.service';

type Posting = { amountPiasters: number } & (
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

  post(descriptionAr: string, entries: readonly Posting[]) {
    return this.prisma.$transaction(async (tx) => {
      const accounts = entries.map(({ kind, userId }) => ({
        kind,
        userId: userId ?? null,
      }));
      await tx.ledgerAccount.createMany({
        data: accounts,
        skipDuplicates: true,
      });
      const resolved = await tx.ledgerAccount.findMany({
        where: { OR: accounts },
      });
      return tx.ledgerTransaction.create({
        data: {
          descriptionAr,
          entryCount: entries.length,
          entries: {
            createMany: {
              data: entries.map(({ kind, userId, amountPiasters }) => {
                const account = resolved.find(
                  (a) => a.kind === kind && a.userId === (userId ?? null),
                );
                if (!account) throw new Error('Ledger Account not found');
                return {
                  accountId: account.id,
                  amountPiasters: asPiasters(amountPiasters),
                };
              }),
            },
          },
        },
        select: { id: true, postedAt: true },
      });
    });
  }

  async wallet(userId: string): Promise<StudentWallet> {
    const entries = await this.prisma.ledgerEntry.findMany({
      where: { account: { kind: 'STUDENT_WALLET', userId } },
      select: {
        amountPiasters: true,
        transaction: {
          select: { id: true, postedAt: true, descriptionAr: true },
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
        amountPiasters: asPiasters(amountPiasters),
      })),
    };
  }
}
