import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  TEACHING_PERMISSION_ERROR_CODES,
  grantTeachingPermissionInputSchema,
  type AdminApprovedTeacherListResponse,
  type AdminApprovedTeacherSummary,
  type AdminTeacherPermissionsResponse,
  type GrantTeachingPermissionResponse,
  type RevokeTeachingPermissionResponse,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { parseWithZod } from '../common/zod-validation';
import { TeacherApplicationStatus, UserRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  TEACHING_PERMISSION_INCLUDE,
  TEACHING_PERMISSION_ORDER_BY,
  lockUserForUpdate,
  resolveValidSubjectGradeKeys,
  selectionPairKey,
  toTeachingPermissionItem,
  type PrismaDbClient,
} from './teacher-application.mapper';

function isPrismaUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const record = error as { code?: unknown; cause?: unknown };
  if (record.code === 'P2002') {
    return true;
  }
  if (record.cause && typeof record.cause === 'object') {
    return (record.cause as { code?: unknown }).code === 'P2002';
  }
  return false;
}

@Injectable()
export class AdminTeachingPermissionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private toApprovedTeacherSummary(record: {
    id: string;
    email: string | null;
    displayName: string | null;
    avatarUrl: string | null;
    teacherApplication: {
      phone: string | null;
      reviewedAt: Date | null;
    } | null;
    _count: {
      teachingPermissions: number;
    };
  }): AdminApprovedTeacherSummary {
    return {
      id: record.id,
      email: record.email,
      displayName: record.displayName,
      avatarUrl: record.avatarUrl,
      phone: record.teacherApplication?.phone ?? null,
      approvedAt: record.teacherApplication?.reviewedAt
        ? record.teacherApplication.reviewedAt.toISOString()
        : null,
      permissionsCount: record._count.teachingPermissions,
    };
  }

  private async loadApprovedTeacherOrThrow(
    db: PrismaDbClient,
    teacherId: string,
  ): Promise<AdminApprovedTeacherSummary> {
    const user = await db.user.findUnique({
      where: { id: teacherId },
      select: {
        id: true,
        email: true,
        displayName: true,
        avatarUrl: true,
        role: true,
        teacherApplication: {
          select: {
            status: true,
            phone: true,
            reviewedAt: true,
          },
        },
        _count: {
          select: {
            teachingPermissions: true,
          },
        },
      },
    });

    if (!user || user.role !== UserRole.TEACHER) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: TEACHING_PERMISSION_ERROR_CODES.TEACHER_NOT_FOUND,
        message: 'حساب المعلم المطلوب غير موجود.',
      });
    }

    if (user.teacherApplication?.status !== TeacherApplicationStatus.APPROVED) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: TEACHING_PERMISSION_ERROR_CODES.TEACHER_NOT_APPROVED,
        message:
          'لا يمكن إدارة صلاحيات التدريس إلا بعد اعتماد طلب انضمام المعلم.',
      });
    }

    return this.toApprovedTeacherSummary(user);
  }

  /**
   * Lists all Teachers with an `APPROVED` Teacher Application ordered by approval recency.
   */
  async listApprovedTeachers(): Promise<AdminApprovedTeacherListResponse> {
    const teachers = await this.prisma.user.findMany({
      where: {
        role: UserRole.TEACHER,
        teacherApplication: {
          is: {
            status: TeacherApplicationStatus.APPROVED,
          },
        },
      },
      orderBy: [
        { teacherApplication: { reviewedAt: 'desc' } },
        { createdAt: 'desc' },
      ],
      select: {
        id: true,
        email: true,
        displayName: true,
        avatarUrl: true,
        teacherApplication: {
          select: {
            phone: true,
            reviewedAt: true,
          },
        },
        _count: {
          select: {
            teachingPermissions: true,
          },
        },
      },
    });

    return {
      teachers: teachers.map((teacher) =>
        this.toApprovedTeacherSummary(teacher),
      ),
    };
  }

  /**
   * Returns an approved Teacher's profile summary and ordered active Teaching Permissions.
   */
  async getTeacherPermissions(
    teacherId: string,
  ): Promise<AdminTeacherPermissionsResponse> {
    const teacher = await this.loadApprovedTeacherOrThrow(
      this.prisma,
      teacherId,
    );
    const permissions = await this.prisma.teachingPermission.findMany({
      where: { teacherId },
      include: TEACHING_PERMISSION_INCLUDE,
      orderBy: TEACHING_PERMISSION_ORDER_BY,
    });

    return {
      teacher: {
        ...teacher,
        permissionsCount: permissions.length,
      },
      permissions: permissions.map(toTeachingPermissionItem),
    };
  }

  /**
   * Grants a single catalog-valid Subject–Grade `TeachingPermission` to an
   * approved Teacher without modifying any of their other permissions.
   */
  async grantPermission(
    adminUserId: string,
    teacherId: string,
    rawBody: unknown,
  ): Promise<GrantTeachingPermissionResponse> {
    const input = parseWithZod(grantTeachingPermissionInputSchema, rawBody);
    const now = this.clock.now();

    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockUserForUpdate(tx, teacherId);
        await this.loadApprovedTeacherOrThrow(tx, teacherId);

        const validKeys = await resolveValidSubjectGradeKeys(tx, [input]);
        if (!validKeys.has(selectionPairKey(input.subjectId, input.gradeId))) {
          throw new BadRequestException({
            statusCode: 400,
            error: 'Bad Request',
            code: TEACHING_PERMISSION_ERROR_CODES.INVALID_CATALOG_SELECTION,
            message:
              'المادة والصف الدراسي المحددان غير متاحين في الكتالوج الدراسي الحالي.',
          });
        }

        const existing = await tx.teachingPermission.findUnique({
          where: {
            teacherId_subjectId_gradeId: {
              teacherId,
              subjectId: input.subjectId,
              gradeId: input.gradeId,
            },
          },
          select: { id: true },
        });
        if (existing) {
          throw new ConflictException({
            statusCode: 409,
            error: 'Conflict',
            code: TEACHING_PERMISSION_ERROR_CODES.TEACHING_PERMISSION_ALREADY_EXISTS,
            message: 'يمتلك المعلم هذه الصلاحية لهذه المادة والصف بالفعل.',
          });
        }

        const created = await tx.teachingPermission.create({
          data: {
            teacherId,
            subjectId: input.subjectId,
            gradeId: input.gradeId,
            grantedById: adminUserId,
            createdAt: now,
          },
          include: TEACHING_PERMISSION_INCLUDE,
        });

        const permissions = await tx.teachingPermission.findMany({
          where: { teacherId },
          include: TEACHING_PERMISSION_INCLUDE,
          orderBy: TEACHING_PERMISSION_ORDER_BY,
        });

        return {
          permission: toTeachingPermissionItem(created),
          permissions: permissions.map(toTeachingPermissionItem),
        };
      });
    } catch (error) {
      if (isPrismaUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          code: TEACHING_PERMISSION_ERROR_CODES.TEACHING_PERMISSION_ALREADY_EXISTS,
          message: 'يمتلك المعلم هذه الصلاحية لهذه المادة والصف بالفعل.',
        });
      }
      throw error;
    }
  }

  /**
   * Revokes a single `TeachingPermission` row owned by an approved Teacher
   * without altering their other Teaching Permissions.
   */
  async revokePermission(
    teacherId: string,
    permissionId: string,
  ): Promise<RevokeTeachingPermissionResponse> {
    return this.prisma.$transaction(async (tx) => {
      await lockUserForUpdate(tx, teacherId);
      await this.loadApprovedTeacherOrThrow(tx, teacherId);

      const deleted = await tx.teachingPermission.deleteMany({
        where: { id: permissionId, teacherId },
      });
      if (deleted.count === 0) {
        throw new NotFoundException({
          statusCode: 404,
          error: 'Not Found',
          code: TEACHING_PERMISSION_ERROR_CODES.TEACHING_PERMISSION_NOT_FOUND,
          message: 'صلاحية التدريس المطلوبة غير موجودة لهذا المعلم.',
        });
      }

      const remaining = await tx.teachingPermission.findMany({
        where: { teacherId },
        include: TEACHING_PERMISSION_INCLUDE,
        orderBy: TEACHING_PERMISSION_ORDER_BY,
      });

      return {
        revokedPermissionId: permissionId,
        permissions: remaining.map(toTeachingPermissionItem),
      };
    });
  }
}
