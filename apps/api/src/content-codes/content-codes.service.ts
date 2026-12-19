import {
  asPiasters,
  batchCommissionPiasters,
  rechargeDateInCairo,
  type ContentCodeBatch,
  type IssueContentCodeBatch,
  type ContentCodeWorkspace,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { generateCode } from '../common/generate-code';
import { LedgerService } from '../ledger/ledger.service';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  Inject,
  Injectable,
} from '@nestjs/common';
import {
  Prisma,
  type ContentCode,
  type ContentCodeBatch as BatchRow,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Target = ContentCodeWorkspace['targets'][number];

@Injectable()
export class ContentCodesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private async pricing(tx: Prisma.TransactionClient, teacherId: string) {
    const [price] = await tx.$queryRaw<
      { minimum: number; commissionRateBps: number }[]
    >`
      SELECT s.min_price_piasters AS minimum,
             coalesce(t.commission_rate_bps, s.commission_rate_bps) AS "commissionRateBps"
      FROM platform_settings s
      LEFT JOIN (
        SELECT commission_rate_bps FROM teacher_profiles
        WHERE user_id = ${teacherId}::uuid FOR SHARE
      ) t ON true
      WHERE s.id = 'default' FOR SHARE OF s
    `;
    return price;
  }

  private targets(
    tx: Prisma.TransactionClient,
    teacherId: string,
    minimum: number,
    input?: IssueContentCodeBatch,
  ) {
    const now = this.clock.now();
    const lectures = Prisma.sql`
      SELECT 'LECTURE' AS "targetType", l.id AS "targetId", l.title, c.title AS "courseTitle", l.price_piasters AS "pricePiasters"
      FROM lectures l JOIN sections s ON s.id=l.section_id JOIN courses c ON c.id=s.course_id
      WHERE c.teacher_id=${teacherId}::uuid AND c.status='PUBLISHED'
        AND access_expiry(c.academic_year, l.access_end_offset_days) > ${now}
        AND l.is_published AND NOT l.is_free AND l.price_piasters >= ${minimum}
    `;
    const packages = Prisma.sql`
      SELECT 'PACKAGE' AS "targetType", p.id AS "targetId", p.name AS title, c.title AS "courseTitle", p.price_piasters AS "pricePiasters"
      FROM packages p JOIN courses c ON c.id=p.course_id
      WHERE c.teacher_id=${teacherId}::uuid AND c.status='PUBLISHED'
        AND access_expiry(c.academic_year, p.access_end_offset_days) > ${now}
        AND p.price_piasters >= ${minimum}
        AND EXISTS (SELECT 1 FROM package_lectures pl JOIN lectures l ON l.id=pl.lecture_id WHERE pl.package_id=p.id AND l.is_published)
    `;
    if (input)
      return tx.$queryRaw<Target[]>(
        input.targetType === 'LECTURE'
          ? Prisma.sql`${lectures} AND l.id=${input.targetId}::uuid FOR SHARE OF c,s,l`
          : Prisma.sql`${packages} AND p.id=${input.targetId}::uuid FOR SHARE OF c,p`,
      );
    return tx.$queryRaw<Target[]>`
      ${lectures} UNION ALL ${packages}
      ORDER BY "courseTitle","targetType",title,"targetId"
    `;
  }

  private async available(tx: Prisma.TransactionClient, teacherId: string) {
    const balance = await tx.ledgerEntry.aggregate({
      where: { account: { kind: 'TEACHER_AVAILABLE', userId: teacherId } },
      _sum: { amountPiasters: true },
    });
    return balance._sum.amountPiasters ?? 0;
  }

  async list(teacherId: string): Promise<ContentCodeWorkspace> {
    // History and the available balance must reflect the same set of charges.
    return this.prisma.$transaction(
      async (tx) => {
        const { commissionRateBps, minimum } = await this.pricing(
          tx,
          teacherId,
        );
        const batches = await tx.contentCodeBatch.findMany({
          where: { teacherId },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        });
        return {
          commissionRateBps,
          availablePiasters: await this.available(tx, teacherId),
          targets: await this.targets(tx, teacherId, minimum),
          batches: batches.map(summary),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async revoke(teacherId: string, id: string, code: string) {
    const now = this.clock.now();
    const result = await this.prisma.contentCode.updateMany({
      where: {
        batchId: id,
        code,
        batch: {
          teacherId,
          expiresOn: { gte: new Date(rechargeDateInCairo(now)) },
        },
        revokedAt: null,
        redeemedAt: null,
      },
      data: { revokedAt: now },
    });
    if (!result.count) throw new NotFoundException('الكود غير متاح للإلغاء.');
    return this.detail(teacherId, id);
  }

  private present(row: BatchRow & { codes: ContentCode[] }): ContentCodeBatch {
    const batch = summary(row);
    const expired = batch.expiresOn < rechargeDateInCairo(this.clock.now());
    return {
      ...batch,
      codes: row.codes.map(({ code, revokedAt, redeemedAt }) => ({
        code,
        status: redeemedAt
          ? 'REDEEMED'
          : revokedAt
            ? 'REVOKED'
            : expired
              ? 'EXPIRED'
              : 'ACTIVE',
      })),
    };
  }

  async detail(teacherId: string, id: string): Promise<ContentCodeBatch> {
    const row = await this.prisma.contentCodeBatch.findUnique({
      where: { id, teacherId },
      include: { codes: { orderBy: { code: 'asc' } } },
    });
    if (!row) throw new NotFoundException('دفعة الأكواد غير موجودة.');
    return this.present(row);
  }

  private checkExpiry(expiresOn: string, now: Date) {
    if (expiresOn < rechargeDateInCairo(now))
      throw new BadRequestException({
        fieldErrors: { expiresOn: 'تاريخ الصلاحية انتهى.' },
      });
  }

  async issue(
    teacherId: string,
    input: IssueContentCodeBatch,
  ): Promise<ContentCodeBatch> {
    const {
      quantity,
      commissionRateBps,
      pricePiasters,
      targetType,
      targetId,
      expiresOn,
      requestId,
    } = input;
    return this.prisma.$transaction(
      async (tx) => {
        // Serialize issuance even before this Teacher has an available account.
        // Read the balance in a fresh snapshot after the previous issuer commits.
        await tx.$executeRaw`SELECT id FROM users WHERE id=${teacherId}::uuid FOR NO KEY UPDATE`;
        const previous = await tx.contentCodeBatch.findUnique({
          where: { teacherId_requestId: { teacherId, requestId } },
          include: { codes: { orderBy: { code: 'asc' } } },
        });
        if (previous) {
          const batch = summary(previous);
          if (
            batch.targetType !== targetType ||
            batch.targetId !== targetId.toLowerCase() ||
            batch.expiresOn !== expiresOn ||
            batch.quantity !== quantity ||
            batch.pricePiasters !== pricePiasters ||
            batch.commissionRateBps !== commissionRateBps
          ) {
            throw new ConflictException('استُخدم رقم الطلب لدفعة أخرى.');
          }
          return this.present(previous);
        }
        const pricing = await this.pricing(tx, teacherId);
        const [target] = await this.targets(
          tx,
          teacherId,
          pricing.minimum,
          input,
        );
        if (
          !target ||
          target.pricePiasters !== pricePiasters ||
          pricing.commissionRateBps !== commissionRateBps
        ) {
          throw new ConflictException({
            code: 'OFFER_CHANGED',
            message: 'تغيّر المحتوى أو السعر أو العمولة. راجع الدفعة مجددًا.',
          });
        }
        this.checkExpiry(expiresOn, this.clock.now());
        const commissionPiasters = batchCommissionPiasters(
          pricePiasters,
          quantity,
          commissionRateBps,
        );
        if (commissionPiasters > 2147483647)
          throw new BadRequestException('قلّل عدد الأكواد.');
        if ((await this.available(tx, teacherId)) < commissionPiasters) {
          throw new ConflictException({
            code: 'INSUFFICIENT_EARNINGS',
            message: 'الأرباح المتاحة لا تكفي لسداد العمولة.',
          });
        }
        const transaction =
          commissionPiasters === 0
            ? null
            : await this.ledger.postInTransaction(tx, 'عمولة أكواد المحتوى', [
                {
                  kind: 'TEACHER_AVAILABLE',
                  userId: teacherId,
                  amountPiasters: asPiasters(-commissionPiasters),
                },
                {
                  kind: 'PLATFORM_REVENUE',
                  amountPiasters: asPiasters(commissionPiasters),
                },
              ]);
        const createdAt = this.clock.now();
        const row = await tx.contentCodeBatch.create({
          data: {
            teacherId,
            requestId,
            title: target.title,
            pricePiasters,
            quantity,
            commissionRateBps,
            commissionPiasters,
            ...(targetType === 'LECTURE'
              ? { lectureId: targetId }
              : { packageId: targetId }),
            expiresOn: new Date(expiresOn),
            createdAt,
            transactionId: transaction?.id,
            codes: {
              createMany: {
                data: Array.from({ length: quantity }, () => ({
                  code: generateCode('CC'),
                })),
              },
            },
          },
          include: { codes: { orderBy: { code: 'asc' } } },
        });
        const result = this.present(row);
        this.checkExpiry(expiresOn, this.clock.now());
        return result;
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }
}

function summary(row: BatchRow) {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    expiresOn: row.expiresOn.toISOString().slice(0, 10),
    targetType: row.lectureId ? ('LECTURE' as const) : ('PACKAGE' as const),
    targetId: row.lectureId ?? row.packageId!,
    quantity: row.quantity,
    pricePiasters: row.pricePiasters,
    commissionRateBps: row.commissionRateBps,
    commissionPiasters: row.commissionPiasters,
  };
}
