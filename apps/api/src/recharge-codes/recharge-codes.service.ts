import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  rechargeDateInCairo,
  type IssueRechargeCodeBatch,
  type RechargeCodeBatch,
  type RechargeCodeBatchSummary,
} from '@ma3afer/shared';
import type { RechargeCodeBatch as BatchRow } from '../generated/prisma/client';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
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

@Injectable()
export class RechargeCodesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private today() {
    return rechargeDateInCairo(this.clock.now());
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
    const unused = batch.expiresOn < this.today() ? 'EXPIRED' : 'ACTIVE';
    return {
      ...batch,
      codes: row.codes.map(({ code, redeemedAt, revokedAt }) => ({
        code,
        status: redeemedAt ? 'REDEEMED' : revokedAt ? 'REVOKED' : unused,
      })),
    };
  }
}
