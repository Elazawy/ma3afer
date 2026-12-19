import { ConflictException, Injectable } from '@nestjs/common';
import { asPiasters, type LecturePurchase } from '@ma3afer/shared';
import { requireVerifiedPhone } from '../phone-verification/require-verified-phone';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from './ledger.service';

@Injectable()
export class LecturePurchasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  async purchase(
    studentId: string,
    { lectureId, pricePiasters }: LecturePurchase,
  ) {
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
        const existingEntitlement = await tx.entitlement.findUnique({
          where: { studentId_lectureId: { studentId, lectureId } },
          select: { id: true },
        });
        if (existingEntitlement) return;

        const [lecture] = await tx.$queryRaw<
          {
            title: string;
            teacherId: string;
            price: number;
            commissionRateBps: number;
          }[]
        >`
          SELECT l.title, c.teacher_id AS "teacherId", l.price_piasters AS price,
                 coalesce(tp.commission_rate_bps, settings.commission_rate_bps) AS "commissionRateBps"
          FROM lectures l
          JOIN sections s ON s.id = l.section_id
          JOIN courses c ON c.id = s.course_id
          LEFT JOIN teacher_profiles tp ON tp.user_id = c.teacher_id
          CROSS JOIN platform_settings settings
          WHERE l.id = ${lectureId}::uuid
            AND c.status = 'PUBLISHED' AND l.is_published AND NOT l.is_free
            AND l.price_piasters >= settings.min_price_piasters
          FOR SHARE OF l, s, c
        `;
        if (!lecture)
          throw new ConflictException({
            code: 'LECTURE_UNAVAILABLE',
            message: 'المحاضرة غير متاحة للشراء.',
          });
        if (lecture.price !== pricePiasters)
          throw new ConflictException({
            code: 'PRICE_CHANGED',
            message: 'تغيّر سعر المحاضرة. حدّث الصفحة لمراجعة السعر.',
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
        const { teacherId, commissionRateBps } = lecture;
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
          lecture.title,
          entries.filter((entry) => entry.amountPiasters !== 0),
        );
        await tx.entitlement.create({
          data: {
            studentId,
            lectureId,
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
      },
      { isolationLevel: 'ReadCommitted' },
    );
    return this.ledger.wallet(studentId);
  }
}
