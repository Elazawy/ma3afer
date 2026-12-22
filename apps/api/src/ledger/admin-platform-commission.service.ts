import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PLATFORM_COMMISSION_ERROR_CODES,
  PLATFORM_SETTING_DEFAULT_ID,
  type PlatformCommissionSettings,
  type SetGlobalCommissionInput,
  type SetTeacherCommissionInput,
  type TeacherPlatformCommissionResponse,
} from '@ma3afer/shared';
import {
  TeacherApplicationStatus,
  UserRole,
  type Prisma,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminPlatformCommissionService {
  constructor(private readonly prisma: PrismaService) {}

  private async readSettings(
    tx: Prisma.TransactionClient,
  ): Promise<PlatformCommissionSettings> {
    const [setting, teachers] = await Promise.all([
      tx.platformSetting.findUniqueOrThrow({
        where: { id: PLATFORM_SETTING_DEFAULT_ID },
        select: { commissionRateBps: true },
      }),
      tx.user.findMany({
        where: {
          role: UserRole.TEACHER,
          teacherApplication: {
            is: { status: TeacherApplicationStatus.APPROVED },
          },
        },
        orderBy: [
          { teacherApplication: { reviewedAt: 'desc' } },
          { createdAt: 'desc' },
          { id: 'asc' },
        ],
        select: {
          id: true,
          displayName: true,
          email: true,
          teacherProfile: {
            select: { commissionRateBps: true },
          },
        },
      }),
    ]);

    const globalCommissionRateBps = setting.commissionRateBps;
    return {
      globalCommissionRateBps,
      teachers: teachers.map((row) => {
        const overrideCommissionRateBps =
          row.teacherProfile?.commissionRateBps ?? null;
        return {
          id: row.id,
          displayName: row.displayName,
          email: row.email,
          overrideCommissionRateBps,
          effectiveCommissionRateBps:
            overrideCommissionRateBps ?? globalCommissionRateBps,
        };
      }),
    };
  }

  getSettings(): Promise<PlatformCommissionSettings> {
    return this.prisma.$transaction((tx) => this.readSettings(tx), {
      isolationLevel: 'RepeatableRead',
    });
  }

  setGlobalRate(
    input: SetGlobalCommissionInput,
  ): Promise<PlatformCommissionSettings> {
    return this.prisma.$transaction(async (tx) => {
      await tx.platformSetting.update({
        where: { id: PLATFORM_SETTING_DEFAULT_ID },
        data: { commissionRateBps: input.commissionRateBps },
      });
      return this.readSettings(tx);
    });
  }

  setTeacherOverride(
    teacherId: string,
    input: SetTeacherCommissionInput,
  ): Promise<TeacherPlatformCommissionResponse> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT id FROM users WHERE id = ${teacherId}::uuid FOR NO KEY UPDATE
      `;
      const user = await tx.user.findUnique({
        where: { id: teacherId },
        select: {
          id: true,
          displayName: true,
          email: true,
          role: true,
          teacherApplication: { select: { status: true } },
        },
      });

      if (!user || user.role !== UserRole.TEACHER) {
        throw new NotFoundException({
          statusCode: 404,
          error: 'Not Found',
          code: PLATFORM_COMMISSION_ERROR_CODES.TEACHER_NOT_FOUND,
          message: 'حساب المعلم المطلوب غير موجود.',
        });
      }

      if (
        user.teacherApplication?.status !== TeacherApplicationStatus.APPROVED
      ) {
        throw new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          code: PLATFORM_COMMISSION_ERROR_CODES.TEACHER_NOT_APPROVED,
          message: 'لا يمكن تعيين عمولة خاصة إلا بعد اعتماد طلب انضمام المعلم.',
        });
      }

      if (input.commissionRateBps === null) {
        await tx.teacherProfile.updateMany({
          where: { userId: teacherId },
          data: { commissionRateBps: null },
        });
      } else {
        await tx.teacherProfile.upsert({
          where: { userId: teacherId },
          create: {
            userId: teacherId,
            commissionRateBps: input.commissionRateBps,
          },
          update: { commissionRateBps: input.commissionRateBps },
        });
      }

      const [setting] = await tx.$queryRaw<{ commissionRateBps: number }[]>`
        SELECT commission_rate_bps AS "commissionRateBps"
        FROM platform_settings
        WHERE id = ${PLATFORM_SETTING_DEFAULT_ID}
        FOR SHARE
      `;
      const globalCommissionRateBps = setting.commissionRateBps;
      const overrideCommissionRateBps = input.commissionRateBps;

      return {
        globalCommissionRateBps,
        teacher: {
          id: user.id,
          displayName: user.displayName,
          email: user.email,
          overrideCommissionRateBps,
          effectiveCommissionRateBps:
            overrideCommissionRateBps ?? globalCommissionRateBps,
        },
      };
    });
  }
}
