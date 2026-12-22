import { ConflictException, Inject, Injectable } from '@nestjs/common';
import {
  asPiasters,
  PLATFORM_SETTING_DEFAULT_ID,
  rechargeDateInCairo,
  type LecturePurchase,
  type PackagePurchase,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { requireVerifiedPhone } from '../phone-verification/require-verified-phone';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { entitledLectures } from './entitlements';
import { LedgerService } from './ledger.service';

type Offer = {
  title: string;
  expiresAt: Date;
  teacherId: string;
  price: number;
  commissionRateBps: number;
};

function matchesIds(reviewed: string[], current: string[]) {
  const ids = new Set(reviewed);
  return (
    reviewed.length === current.length && current.every((id) => ids.has(id))
  );
}

@Injectable()
export class PurchasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private async pricedOffer(
    tx: Prisma.TransactionClient,
    content: Prisma.Sql,
  ): Promise<Offer | undefined> {
    const [offer] = await tx.$queryRaw<Offer[]>`
      SELECT item.title, access_expiry(item.academic_year, item.access_end_offset_days) AS "expiresAt", item.teacher_id AS "teacherId", item.price_piasters AS price,
             coalesce(tp.commission_rate_bps, settings.commission_rate_bps) AS "commissionRateBps"
      FROM (${content}) item
      LEFT JOIN teacher_profiles tp ON tp.user_id = item.teacher_id
      CROSS JOIN platform_settings settings
      WHERE settings.id = ${PLATFORM_SETTING_DEFAULT_ID}
        AND item.price_piasters >= settings.min_price_piasters
      FOR SHARE OF settings
    `;
    return offer;
  }

  private async lectureOffer(tx: Prisma.TransactionClient, lectureId: string) {
    const lecture = await this.pricedOffer(
      tx,
      Prisma.sql`
      SELECT l.title, c.teacher_id, l.price_piasters, c.academic_year, l.access_end_offset_days
      FROM lectures l
      JOIN sections s ON s.id = l.section_id
      JOIN courses c ON c.id = s.course_id
      WHERE l.id = ${lectureId}::uuid
        AND c.status = 'PUBLISHED' AND l.is_published AND NOT l.is_free
      FOR SHARE OF l, s, c
    `,
    );
    if (!lecture)
      throw new ConflictException({
        code: 'LECTURE_UNAVAILABLE',
        message: 'المحاضرة غير متاحة للشراء.',
      });
    return lecture;
  }

  private async packageOffer(
    tx: Prisma.TransactionClient,
    input: PackagePurchase,
  ) {
    const { packageId } = input;
    // Teacher edits take FOR UPDATE on the Course. Read membership only
    // after acquiring this lock, with a fresh READ COMMITTED snapshot.
    await tx.$executeRaw`
      SELECT c.id FROM courses c JOIN packages p ON p.course_id = c.id
      WHERE p.id = ${packageId}::uuid FOR SHARE OF c
    `;
    const offer = await this.pricedOffer(
      tx,
      Prisma.sql`
      SELECT p.name AS title, c.teacher_id, p.price_piasters, c.academic_year, p.access_end_offset_days
      FROM packages p
      JOIN courses c ON c.id = p.course_id
      WHERE p.id = ${packageId}::uuid AND c.status = 'PUBLISHED'
      FOR SHARE OF p
    `,
    );
    if (!offer)
      throw new ConflictException({
        code: 'PACKAGE_UNAVAILABLE',
        message: 'الباقة غير متاحة للشراء.',
      });
    const members = await tx.$queryRaw<{ id: string }[]>`
      SELECT l.id FROM package_lectures pl
      JOIN lectures l ON l.id = pl.lecture_id
      JOIN sections s ON s.id = l.section_id
      JOIN packages p ON p.id = pl.package_id AND p.course_id = s.course_id
      WHERE pl.package_id = ${packageId}::uuid AND l.is_published
      FOR SHARE OF l
    `;
    const memberIds = members.map(({ id }) => id);
    const overlap = await tx.lecture.findMany({
      where: {
        id: { in: memberIds },
        ...entitledLectures(input.expectedUserId, this.clock.now()),
      },
      select: { id: true },
    });
    if (
      !matchesIds(input.lectureIds, memberIds) ||
      !matchesIds(
        input.overlapLectureIds,
        overlap.map(({ id }) => id),
      )
    ) {
      throw new ConflictException({
        code: 'PACKAGE_CHANGED',
        message: 'تغيّرت محاضرات الباقة. راجعها مجددًا قبل الشراء.',
      });
    }
    return offer;
  }

  private assertAccessTerms(offer: Offer, reviewedDate?: string) {
    if (
      offer.expiresAt <= this.clock.now() ||
      (reviewedDate &&
        reviewedDate !==
          rechargeDateInCairo(new Date(offer.expiresAt.getTime() - 1)))
    ) {
      throw new ConflictException({
        code: 'ACCESS_TERMS_CHANGED',
        message: 'انتهت مدة الوصول أو تغيّرت. راجع تاريخ الانتهاء قبل الشراء.',
      });
    }
  }

  async purchase(studentId: string, input: LecturePurchase | PackagePurchase) {
    if (input.expectedUserId !== studentId) {
      throw new ConflictException({
        code: 'ACCOUNT_CHANGED',
        message: 'تغيّر الحساب. راجع الشراء مجددًا.',
      });
    }
    const { pricePiasters } = input;
    const target =
      'packageId' in input
        ? { packageId: input.packageId }
        : { lectureId: input.lectureId };
    await this.prisma.$transaction(
      async (tx) => {
        await requireVerifiedPhone(tx, studentId);
        // Serialize spends per Wallet. The balance query must use a fresh
        // READ COMMITTED snapshot after any previous spender releases this lock.
        const [wallet] = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM ledger_accounts
          WHERE kind = 'STUDENT_WALLET' AND user_id = ${studentId}::uuid
          FOR NO KEY UPDATE
        `;
        const existingEntitlement = await tx.entitlement.findFirst({
          where: { studentId, ...target, supersededAt: null },
          select: {
            purchase: { select: { id: true } },
            expiresAt: true,
            revokedAt: true,
          },
        });
        // Completed Purchases are idempotent even when access has since ended.
        // A past grant without a receipt must never look like a successful payment.
        if (existingEntitlement) {
          const { purchase, revokedAt, expiresAt } = existingEntitlement;
          if (purchase || (!revokedAt && expiresAt > this.clock.now())) return;
          throw new ConflictException({
            code: 'ENTITLEMENT_INACTIVE',
            message: 'انتهت صلاحية الوصول السابقة. لم يُخصم أي مبلغ.',
          });
        }

        const offer =
          'packageId' in input
            ? await this.packageOffer(tx, input)
            : await this.lectureOffer(tx, input.lectureId);
        if (
          'lectureId' in input &&
          (await tx.lecture.findFirst({
            where: {
              id: input.lectureId,
              ...entitledLectures(studentId, this.clock.now()),
            },
            select: { id: true },
          }))
        )
          return;
        this.assertAccessTerms(offer, input.accessEndsOn);
        if (offer.price !== pricePiasters)
          throw new ConflictException({
            code: 'PRICE_CHANGED',
            message: 'تغيّر السعر. حدّث الصفحة لمراجعة السعر.',
          });
        const balance =
          wallet &&
          (await tx.ledgerEntry.aggregate({
            where: { accountId: wallet.id },
            _sum: { amountPiasters: true },
          }));
        if ((balance?._sum.amountPiasters ?? 0) < pricePiasters) {
          throw new ConflictException({
            code: 'INSUFFICIENT_BALANCE',
            message: 'رصيد المحفظة غير كافٍ.',
          });
        }
        const { teacherId, commissionRateBps } = offer;
        // Int32 price × at most 10,000 is safe. Round half up once, then give the Teacher the remainder.
        const commissionPiasters = Math.floor(
          (pricePiasters * commissionRateBps + 5000) / 10000,
        );
        const earningPiasters = pricePiasters - commissionPiasters;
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
        const transaction = await this.ledger.postInTransaction(
          tx,
          offer.title,
          entries.filter((entry) => entry.amountPiasters !== 0),
        );
        await tx.entitlement.create({
          data: {
            studentId,
            ...target,
            expiresAt: offer.expiresAt,
            purchase: {
              create: {
                teacherId,
                transactionId: transaction.id,
                pricePiasters,
                commissionRateBps,
                commissionPiasters,
                earningPiasters,
              },
            },
          },
        });
        // A lock wait during posting can cross the expiry boundary.
        this.assertAccessTerms(offer);
      },
      { isolationLevel: 'ReadCommitted' },
    );
    return this.ledger.wallet(studentId);
  }
}
