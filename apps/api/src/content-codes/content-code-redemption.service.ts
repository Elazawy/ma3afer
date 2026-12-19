import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
} from '@nestjs/common';
import {
  rechargeDateInCairo,
  type ContentCodeRedemption,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import type {
  ContentCode,
  ContentCodeBatch,
  Prisma,
} from '../generated/prisma/client';
import { requireVerifiedPhone } from '../phone-verification/require-verified-phone';
import { PrismaService } from '../prisma/prisma.service';

type Target = Omit<ContentCodeRedemption, 'expiresAt'> & { expiresAt: Date };

type Claim = Pick<ContentCode, 'redeemedAt' | 'revokedAt'> &
  Pick<ContentCodeBatch, 'lectureId' | 'packageId' | 'expiresOn'>;

@Injectable()
export class ContentCodeRedemptionService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private assertRedeemable(
    target: Target | undefined,
    expiresOn: Date,
    redeemedAt: Date,
  ): asserts target is Target {
    if (!target || target.expiresAt <= redeemedAt)
      throw new ConflictException({
        code: 'CONTENT_UNAVAILABLE',
        message: 'المحتوى غير متاح حاليًا.',
      });
    if (expiresOn < new Date(rechargeDateInCairo(redeemedAt))) {
      throw new ConflictException({
        code: 'CONTENT_CODE_EXPIRED',
        message: 'انتهت صلاحية كود المحتوى.',
      });
    }
  }

  async redeem(
    studentId: string,
    code: string,
  ): Promise<ContentCodeRedemption> {
    return this.prisma.$transaction(async (tx) => {
      await requireVerifiedPhone(tx, studentId);
      // Lock before checking status so concurrent redemption and revocation see the winner.
      const [claim] = await tx.$queryRaw<Claim[]>`
        SELECT c.redeemed_at AS "redeemedAt", c.revoked_at AS "revokedAt",
               b.expires_on AS "expiresOn", b.lecture_id AS "lectureId", b.package_id AS "packageId"
        FROM content_codes c JOIN content_code_batches b ON b.id = c.batch_id
        WHERE c.code = ${code} FOR UPDATE OF c
      `;
      if (!claim)
        throw new BadRequestException({
          code: 'INVALID_CONTENT_CODE',
          message: 'كود المحتوى غير صحيح.',
        });
      if (claim.redeemedAt)
        throw new ConflictException({
          code: 'CONTENT_CODE_REDEEMED',
          message: 'استُخدم كود المحتوى من قبل.',
        });
      if (claim.revokedAt)
        throw new ConflictException({
          code: 'CONTENT_CODE_REVOKED',
          message: 'أُلغي كود المحتوى.',
        });
      const { lectureId, packageId } = claim;
      const target = lectureId
        ? await this.lecture(tx, lectureId)
        : await this.package(tx, packageId!);
      const redeemedAt = this.clock.now();
      this.assertRedeemable(target, claim.expiresOn, redeemedAt);
      await tx.contentCode.update({ where: { code }, data: { redeemedAt } });
      // Preserve historical receipts and code use. A current grant still wins
      // the unique constraint and rolls back the claim below.
      const access = { studentId, lectureId, packageId };
      await tx.entitlement.updateMany({
        where: {
          ...access,
          supersededAt: null,
          OR: [
            { revokedAt: { not: null } },
            { expiresAt: { lte: redeemedAt } },
          ],
        },
        data: { supersededAt: redeemedAt },
      });
      const grant = await tx.entitlement.createMany({
        data: [{ ...access, contentCode: code, expiresAt: target.expiresAt }],
        skipDuplicates: true,
      });
      if (!grant.count)
        throw new ConflictException({
          code: 'EXISTING_ENTITLEMENT',
          message: 'سبق منحك هذا المحتوى. لم يُستخدم الكود.',
        });
      this.assertRedeemable(target, claim.expiresOn, this.clock.now());
      return { ...target, expiresAt: target.expiresAt.toISOString() };
    });
  }

  private async lecture(tx: Prisma.TransactionClient, lectureId: string) {
    const [lecture] = await tx.$queryRaw<Target[]>`
      SELECT 'LECTURE' AS "targetType", l.id AS "targetId", l.title, c.id AS "courseId",
             access_expiry(c.academic_year, l.access_end_offset_days) AS "expiresAt"
      FROM lectures l JOIN sections s ON s.id = l.section_id JOIN courses c ON c.id = s.course_id
      WHERE l.id = ${lectureId}::uuid AND c.status = 'PUBLISHED' AND l.is_published
      FOR SHARE OF c, s, l
    `;
    return lecture;
  }

  private async package(tx: Prisma.TransactionClient, packageId: string) {
    // Teacher edits lock the Course first. Read the current members after any edit commits.
    await tx.$executeRaw`
      SELECT c.id FROM courses c JOIN packages p ON p.course_id = c.id
      WHERE p.id = ${packageId}::uuid FOR SHARE OF c
    `;
    const [target] = await tx.$queryRaw<Target[]>`
      SELECT 'PACKAGE' AS "targetType", p.id AS "targetId", p.name AS title, c.id AS "courseId",
             access_expiry(c.academic_year, p.access_end_offset_days) AS "expiresAt"
      FROM packages p JOIN courses c ON c.id = p.course_id
      WHERE p.id = ${packageId}::uuid AND c.status = 'PUBLISHED'
        AND EXISTS (SELECT 1 FROM package_lectures pl JOIN lectures l ON l.id = pl.lecture_id
                    WHERE pl.package_id = p.id AND l.is_published)
      FOR SHARE OF p
    `;
    return target;
  }
}
