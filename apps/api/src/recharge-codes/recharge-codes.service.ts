import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  asPiasters,
  rechargeDateInCairo,
  type IssueRechargeCodeBatch,
  type RechargeCodeBatch,
  type RechargeCodeBatchSummary,
} from '@ma3afer/shared';
import type {
  RechargeCode,
  RechargeCodeBatch as BatchRow,
} from '../generated/prisma/client';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { LedgerService } from '../ledger/ledger.service';
import { requireVerifiedPhone } from '../phone-verification/require-verified-phone';
import { PrismaService } from '../prisma/prisma.service';

// Each character carries five random bits. Omit visually ambiguous I, O, 0 and 1.
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateCode(): string {
  const chars = Array.from(
    randomBytes(20),
    (byte) => alphabet[byte % alphabet.length],
  );
  return 'RC-' + chars.join('').match(/.{5}/g)!.join('-');
}

function summary(row: BatchRow, quantity: number): RechargeCodeBatchSummary {
  return {
    id: row.id,
    teacherId: row.teacherId,
    valuePiasters: row.valuePiasters,
    quantity,
    createdAt: row.createdAt.toISOString(),
    expiresOn: row.expiresOn.toISOString().slice(0, 10),
  };
}

function isExpired(expiresOn: Date, now: Date) {
  return expiresOn < new Date(rechargeDateInCairo(now));
}

function codeStatus(
  row: Pick<RechargeCode, 'redeemedAt' | 'revokedAt'>,
  expired: boolean,
) {
  if (row.redeemedAt) return 'REDEEMED';
  if (row.revokedAt) return 'REVOKED';
  return expired ? 'EXPIRED' : 'ACTIVE';
}

const unavailableMessages = {
  REDEEMED: 'استُخدم كود الشحن من قبل.',
  REVOKED: 'أُلغي كود الشحن.',
  EXPIRED: 'انتهت صلاحية كود الشحن.',
};

@Injectable()
export class RechargeCodesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private today() {
    return rechargeDateInCairo(this.clock.now());
  }

  async redeem(userId: string, code: string) {
    return this.prisma.$transaction(async (tx) => {
      await requireVerifiedPhone(tx, userId);
      // Serialize claims and Admin revocation before reading the code's status.
      const [row] = await tx.$queryRaw<
        (Pick<RechargeCode, 'redeemedAt' | 'revokedAt'> &
          Pick<BatchRow, 'valuePiasters' | 'expiresOn'>)[]
      >`
        SELECT c.redeemed_at AS "redeemedAt", c.revoked_at AS "revokedAt",
               b.value_piasters AS "valuePiasters", b.expires_on AS "expiresOn"
        FROM recharge_codes c JOIN recharge_code_batches b ON b.id = c.batch_id
        WHERE c.code = ${code}
        FOR UPDATE OF c
      `;
      if (!row)
        throw new BadRequestException({
          code: 'INVALID_RECHARGE_CODE',
          message: 'كود الشحن غير صحيح.',
        });
      const redeemedAt = this.clock.now();
      const status = codeStatus(row, isExpired(row.expiresOn, redeemedAt));
      if (status !== 'ACTIVE')
        throw new ConflictException({
          code: 'RECHARGE_CODE_' + status,
          message: unavailableMessages[status],
        });
      const amount = row.valuePiasters;
      const posting = await this.ledger.postInTransaction(
        tx,
        'شحن المحفظة بكود شحن',
        [
          {
            kind: 'RECHARGE_CODE_LIABILITY',
            amountPiasters: asPiasters(-amount),
          },
          {
            kind: 'STUDENT_WALLET',
            userId,
            amountPiasters: asPiasters(amount),
          },
        ],
      );
      await tx.rechargeCode.update({
        where: { code },
        data: { redeemedAt, redeemedById: userId, transactionId: posting.id },
      });
      return this.ledger.wallet(userId, tx);
    });
  }

  async list() {
    const rows = await this.prisma.rechargeCodeBatch.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { codes: true } } },
    });
    return { batches: rows.map((row) => summary(row, row._count.codes)) };
  }

  async issue(input: IssueRechargeCodeBatch) {
    if (input.expiresOn < this.today())
      throw new BadRequestException({
        fieldErrors: { expiresOn: 'تاريخ الصلاحية انتهى.' },
      });
    if (input.teacherId) {
      const teacher = await this.prisma.user.findFirst({
        where: {
          id: input.teacherId,
          role: 'TEACHER',
          teacherApplication: { status: 'APPROVED' },
        },
        select: { id: true },
      });
      if (!teacher)
        throw new BadRequestException({
          fieldErrors: { teacherId: 'اختر معلمًا معتمدًا.' },
        });
    }
    const batch = await this.prisma.rechargeCodeBatch.create({
      data: {
        valuePiasters: input.valuePiasters,
        expiresOn: new Date(input.expiresOn),
        teacherId: input.teacherId,
        codes: {
          createMany: {
            data: Array.from({ length: input.quantity }, () => ({
              code: generateCode(),
            })),
          },
        },
      },
    });
    return this.detail(batch.id);
  }

  async revoke(id: string) {
    await this.prisma.rechargeCode.updateMany({
      where: {
        batchId: id,
        redeemedAt: null,
        revokedAt: null,
        batch: { expiresOn: { gte: new Date(this.today()) } },
      },
      data: { revokedAt: this.clock.now() },
    });
    return this.detail(id);
  }

  async detail(id: string): Promise<RechargeCodeBatch> {
    const row = await this.prisma.rechargeCodeBatch.findUnique({
      where: { id },
      include: { codes: { orderBy: { code: 'asc' } } },
    });
    if (!row) throw new NotFoundException('دفعة أكواد الشحن غير موجودة.');
    const batch = summary(row, row.codes.length);
    const expired = isExpired(row.expiresOn, this.clock.now());
    return {
      ...batch,
      codes: row.codes.map((item) => ({
        code: item.code,
        status: codeStatus(item, expired),
      })),
    };
  }
}
