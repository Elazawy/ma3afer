import { Inject, Injectable } from '@nestjs/common';
import { asPiasters, type Piasters, type StudentWallet } from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import type { Prisma, TopUp } from '../generated/prisma/client';
import {
  requireVerifiedPhone,
  studentPhone,
} from '../phone-verification/require-verified-phone';
import { PrismaService } from '../prisma/prisma.service';
import { availableTopUpMethods } from './paymob.client';
import {
  accessExpiry,
  lectureGrants,
  entitledLectures,
  validEntitlement,
} from './entitlements';
import { walletTopUp } from './wallet-top-up';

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
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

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
    for (const entry of entries) {
      if (entry.kind === 'STUDENT_WALLET') {
        await requireVerifiedPhone(tx, entry.userId);
      }
    }
    return this.postEntries(tx, descriptionAr, entries);
  }

  // A signed settlement completes an already authorized Top-Up. A later
  // phone release must never strand or redirect money paid to Paymob.
  settleTopUpInTransaction(tx: Prisma.TransactionClient, topUp: TopUp) {
    return this.postEntries(tx, 'شحن المحفظة عبر باي موب', [
      {
        kind: 'STUDENT_WALLET',
        userId: topUp.userId,
        amountPiasters: asPiasters(topUp.amountPiasters),
      },
      {
        kind: 'PAYMOB_CLEARING',
        amountPiasters: asPiasters(-topUp.amountPiasters),
      },
    ]);
  }

  private async postEntries(
    tx: Prisma.TransactionClient,
    descriptionAr: string,
    entries: readonly Posting[],
  ) {
    const legs = entries.map(({ kind, userId, amountPiasters }) => ({
      account: { kind, userId: userId?.toLowerCase() ?? null },
      amountPiasters: asPiasters(amountPiasters),
    }));
    const accounts = legs.map((leg) => leg.account);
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
    return this.postToAccounts(tx, descriptionAr, data);
  }

  async reversePurchaseInTransaction(
    tx: Prisma.TransactionClient,
    sale: {
      descriptionAr: string;
      entries: { accountId: string; amountPiasters: number }[];
    },
  ) {
    // An Admin reversal restores the original accounts even if the Student
    // has lost verification or the Teacher has since changed roles.
    return this.postToAccounts(
      tx,
      sale.descriptionAr,
      sale.entries.map(({ accountId, amountPiasters }) => ({
        accountId,
        amountPiasters: asPiasters(-amountPiasters),
      })),
    );
  }

  private postToAccounts(
    tx: Prisma.TransactionClient,
    descriptionAr: string,
    data: { accountId: string; amountPiasters: Piasters }[],
  ) {
    return tx.ledgerTransaction.create({
      data: {
        descriptionAr,
        entryCount: data.length,
        entries: { createMany: { data } },
      },
      select: { id: true, postedAt: true },
    });
  }

  async wallet(userId: string): Promise<StudentWallet> {
    const now = this.clock.now();
    // A callback can commit between independent queries. Read receipts,
    // activity and balance from the same snapshot on every Wallet response.
    const [topUps, entries, lectures, packages, profile] =
      await this.prisma.$transaction(
        [
          this.prisma.topUp.findMany({
            where: { userId },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          }),
          this.prisma.ledgerEntry.findMany({
            where: { account: { kind: 'STUDENT_WALLET', userId } },
            select: {
              amountPiasters: true,
              transaction: {
                select: {
                  id: true,
                  postedAt: true,
                  descriptionAr: true,
                  purchase: {
                    select: {
                      id: true,
                      status: true,
                      entitlementId: true,
                      entitlement: {
                        select: { lectureId: true, packageId: true },
                      },
                    },
                  },
                  refund: {
                    select: { purchase: { select: { transactionId: true } } },
                  },
                  rechargeCode: { select: { transactionId: true } },
                },
              },
            },
            orderBy: [
              { transaction: { postedAt: 'desc' } },
              { transactionId: 'desc' },
            ],
          }),
          this.prisma.lecture.findMany({
            where: {
              ...entitledLectures(userId, now),
              isPublished: true,
              section: { course: { status: 'PUBLISHED' } },
            },
            select: { id: true, ...lectureGrants(userId, now) },
            orderBy: { id: 'asc' },
          }),
          this.prisma.package.findMany({
            where: {
              entitlements: { some: validEntitlement(userId, now) },
              course: { status: 'PUBLISHED' },
            },
            select: {
              id: true,
              entitlements: {
                where: validEntitlement(userId, now),
                select: { expiresAt: true },
              },
            },
            orderBy: { id: 'asc' },
          }),
          this.prisma.studentProfile.findUnique({
            where: { userId },
            select: { phone: true, phoneVerified: true, verifiedPhone: true },
          }),
        ],
        { isolationLevel: 'RepeatableRead' },
      );
    const canCheckout = profile && studentPhone(profile).phoneVerified;
    const topUpMethods = availableTopUpMethods();
    const total = entries.reduce(
      (sum, entry) => sum + BigInt(entry.amountPiasters),
      0n,
    );
    return {
      ...((lectures.length || packages.length) && {
        access: {
          lectureExpiresAt: Object.fromEntries(
            lectures.map((lecture) => [
              lecture.id,
              accessExpiry(lecture)!.toISOString(),
            ]),
          ),
          packageExpiresAt: Object.fromEntries(
            packages.map((pkg) => [
              pkg.id,
              pkg.entitlements[0].expiresAt.toISOString(),
            ]),
          ),
          lectureIds: lectures.map(({ id }) => id),
          packageIds: packages.map(({ id }) => id),
        },
      }),
      ...(topUpMethods.length > 0 && { topUpMethods }),
      ...(topUps.length > 0 && {
        topUps: topUps.map((row) =>
          walletTopUp(canCheckout ? row : { ...row, checkoutUrl: null }, now),
        ),
      }),
      balancePiasters: asPiasters(Number(total)),
      activity: entries.map(({ transaction, amountPiasters }) => ({
        transactionId: transaction.id,
        postedAt: transaction.postedAt.toISOString(),
        descriptionAr: transaction.descriptionAr,
        ...(transaction.purchase && {
          purchase: {
            id: transaction.purchase.id,
            status: transaction.purchase.status,
            entitlementId: transaction.purchase.entitlementId,
            ...(transaction.purchase.entitlement.packageId
              ? { packageId: transaction.purchase.entitlement.packageId }
              : { lectureId: transaction.purchase.entitlement.lectureId! }),
          },
        }),
        ...(transaction.refund && {
          refundOfTransactionId: transaction.refund.purchase.transactionId,
        }),
        ...(transaction.rechargeCode && {
          topUpMethod: 'RECHARGE_CODE' as const,
        }),
        amountPiasters: asPiasters(amountPiasters),
      })),
    };
  }
}
