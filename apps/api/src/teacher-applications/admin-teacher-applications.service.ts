import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  TEACHER_APPLICATION_ERROR_CODES,
  approveTeacherApplicationInputSchema,
  listAdminTeacherApplicationsQuerySchema,
  rejectTeacherApplicationInputSchema,
  type AdminTeacherApplicationDetail,
  type AdminTeacherApplicationDetailResponse,
  type AdminTeacherApplicationFilterStatus,
  type AdminTeacherApplicationListResponse,
  type NationalIdMimeType,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { parseWithZod } from '../common/zod-validation';
import {
  TeacherApplicationStatus,
  type Prisma,
} from '../generated/prisma/client';
import { notifyTeacherApplicationDecision } from '../notifications/notify';
import { PrismaService } from '../prisma/prisma.service';
import {
  PRIVATE_EVIDENCE_STORAGE,
  type PrivateEvidenceStorage,
} from '../storage/private-evidence-storage';
import { readStoredNationalIdOrThrow } from './national-id-file';
import {
  ADMIN_APPLICATION_INCLUDE,
  TEACHING_PERMISSION_INCLUDE,
  TEACHING_PERMISSION_ORDER_BY,
  deduplicateSelections,
  lockUserForUpdate,
  resolveValidSubjectGradeKeys,
  selectionPairKey,
  toTeacherApplication,
  toTeachingPermissionItem,
  type AdminTeacherApplicationRecord,
  type PrismaDbClient,
} from './teacher-application.mapper';

@Injectable()
export class AdminTeacherApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(PRIVATE_EVIDENCE_STORAGE)
    private readonly storage: PrivateEvidenceStorage,
  ) {}

  private async mapDetailRecord(
    db: PrismaDbClient,
    record: AdminTeacherApplicationRecord,
  ): Promise<AdminTeacherApplicationDetail> {
    const [validKeys, permissions] = await Promise.all([
      resolveValidSubjectGradeKeys(db, record.requestedSelections),
      db.teachingPermission.findMany({
        where: { teacherId: record.userId },
        include: TEACHING_PERMISSION_INCLUDE,
        orderBy: TEACHING_PERMISSION_ORDER_BY,
      }),
    ]);

    return {
      ...toTeacherApplication(record, validKeys),
      submissionNumber: record.submissionNumber,
      applicant: record.user,
      reviewedBy: record.reviewedBy,
      grantedPermissions: permissions.map(toTeachingPermissionItem),
    };
  }

  /**
   * Lists non-draft Teacher Applications (`SUBMITTED | APPROVED | REJECTED`)
   * ordered by newest submission alongside live status counts.
   */
  async listApplications(
    rawQuery: unknown,
  ): Promise<AdminTeacherApplicationListResponse> {
    const query = parseWithZod(
      listAdminTeacherApplicationsQuerySchema,
      rawQuery,
    );

    const [groupedCounts, applications] = await Promise.all([
      this.prisma.teacherApplication.groupBy({
        by: ['status'],
        where: {
          status: { not: TeacherApplicationStatus.DRAFT },
        },
        _count: { _all: true },
      }),
      this.prisma.teacherApplication.findMany({
        where: {
          status: query.status ?? { not: TeacherApplicationStatus.DRAFT },
        },
        orderBy: [{ submittedAt: 'desc' }, { updatedAt: 'desc' }],
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              avatarUrl: true,
            },
          },
          _count: {
            select: {
              requestedSelections: true,
            },
          },
        },
      }),
    ]);

    const counts = {
      submitted: 0,
      approved: 0,
      rejected: 0,
    };
    for (const row of groupedCounts) {
      if (row.status === TeacherApplicationStatus.SUBMITTED) {
        counts.submitted = row._count._all;
      } else if (row.status === TeacherApplicationStatus.APPROVED) {
        counts.approved = row._count._all;
      } else if (row.status === TeacherApplicationStatus.REJECTED) {
        counts.rejected = row._count._all;
      }
    }

    const teacherIds = applications.map((item) => item.userId);
    const permissionCounts =
      teacherIds.length > 0
        ? await this.prisma.teachingPermission.groupBy({
            by: ['teacherId'],
            where: {
              teacherId: { in: teacherIds },
            },
            _count: { _all: true },
          })
        : [];
    const permissionCountByTeacher = new Map(
      permissionCounts.map((row) => [row.teacherId, row._count._all]),
    );

    return {
      applications: applications.map((app) => ({
        id: app.id,
        status: app.status as AdminTeacherApplicationFilterStatus,
        applicant: app.user,
        phone: app.phone,
        phoneVerified: app.phoneVerified,
        yearsOfExperience: app.yearsOfExperience,
        requestedSelectionsCount: app._count.requestedSelections,
        grantedPermissionsCount: permissionCountByTeacher.get(app.userId) ?? 0,
        hasNationalIdDocument: app.nationalIdStorageKey !== null,
        submittedAt: app.submittedAt ? app.submittedAt.toISOString() : null,
        reviewedAt: app.reviewedAt ? app.reviewedAt.toISOString() : null,
        rejectionReason: app.rejectionReason,
        createdAt: app.createdAt.toISOString(),
        updatedAt: app.updatedAt.toISOString(),
      })),
      counts,
    };
  }

  /**
   * Returns full review details for a non-draft Teacher Application.
   */
  async getApplicationDetail(
    applicationId: string,
  ): Promise<AdminTeacherApplicationDetailResponse> {
    const existing = await this.prisma.teacherApplication.findFirst({
      where: {
        id: applicationId,
        status: { not: TeacherApplicationStatus.DRAFT },
      },
      include: ADMIN_APPLICATION_INCLUDE,
    });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_FOUND,
        message: 'طلب الانضمام المطلوب غير موجود.',
      });
    }

    return {
      application: await this.mapDetailRecord(this.prisma, existing),
    };
  }

  /**
   * Loads private National ID document bytes for a non-draft Teacher Application on behalf of an Admin.
   */
  async getApplicationNationalIdObject(applicationId: string): Promise<{
    body: Buffer;
    mimeType: NationalIdMimeType;
    fileName: string;
  }> {
    const application = await this.prisma.teacherApplication.findFirst({
      where: {
        id: applicationId,
        status: { not: TeacherApplicationStatus.DRAFT },
      },
      select: {
        id: true,
        nationalIdStorageKey: true,
        nationalIdFileName: true,
        nationalIdMimeType: true,
      },
    });
    if (!application) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_FOUND,
        message: 'طلب الانضمام المطلوب غير موجود.',
      });
    }

    return readStoredNationalIdOrThrow(this.storage, application);
  }

  private async lockSubmittedApplicationForReview(
    tx: Prisma.TransactionClient,
    applicationId: string,
    submissionNumber = 1,
  ): Promise<{ id: string; userId: string }> {
    const lookup = await tx.teacherApplication.findFirst({
      where: {
        id: applicationId,
        status: { not: TeacherApplicationStatus.DRAFT },
      },
      select: { id: true, userId: true },
    });
    if (!lookup) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_FOUND,
        message: 'طلب الانضمام المطلوب غير موجود.',
      });
    }

    await lockUserForUpdate(tx, lookup.userId);

    const existing = await tx.teacherApplication.findUnique({
      where: { id: applicationId },
      select: { id: true, userId: true, status: true, submissionNumber: true },
    });
    if (!existing || existing.status === TeacherApplicationStatus.DRAFT) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_FOUND,
        message: 'طلب الانضمام المطلوب غير موجود.',
      });
    }

    if (
      existing.status !== TeacherApplicationStatus.SUBMITTED ||
      existing.submissionNumber !== submissionNumber
    ) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_SUBMITTED,
        message:
          'لم تعد هذه النسخة من الطلب متاحة للمراجعة. حدّث الصفحة لعرض أحدث نسخة.',
      });
    }

    return { id: existing.id, userId: existing.userId };
  }

  /**
   * Atomically records manual phone verification, transitions a `SUBMITTED`
   * Teacher Application to `APPROVED`, and grants unique `TeachingPermission` rows.
   */
  async approveApplication(
    adminUserId: string,
    applicationId: string,
    rawBody: unknown,
  ): Promise<AdminTeacherApplicationDetailResponse> {
    const input = parseWithZod(approveTeacherApplicationInputSchema, rawBody);
    const uniquePermissions = deduplicateSelections(input.permissions);
    const now = this.clock.now();

    const detail = await this.prisma.$transaction(async (tx) => {
      const existing = await this.lockSubmittedApplicationForReview(
        tx,
        applicationId,
        input.submissionNumber,
      );

      const validKeys = await resolveValidSubjectGradeKeys(
        tx,
        uniquePermissions,
      );
      const hasInvalidPermission = uniquePermissions.some(
        (pair) =>
          !validKeys.has(selectionPairKey(pair.subjectId, pair.gradeId)),
      );
      if (hasInvalidPermission) {
        throw new BadRequestException({
          statusCode: 400,
          error: 'Bad Request',
          code: TEACHER_APPLICATION_ERROR_CODES.INVALID_CATALOG_SELECTION,
          message:
            'بعض صلاحيات المواد والصفوف المحددة غير متاحة في الكتالوج الدراسي الحالي.',
        });
      }

      const updated = await tx.teacherApplication.update({
        where: { id: existing.id },
        data: {
          status: TeacherApplicationStatus.APPROVED,
          phoneVerified: true,
          phoneVerifiedAt: now,
          reviewedAt: now,
          reviewedById: adminUserId,
          rejectionReason: null,
        },
        include: ADMIN_APPLICATION_INCLUDE,
      });

      await tx.teachingPermission.createMany({
        data: uniquePermissions.map((pair) => ({
          teacherId: existing.userId,
          subjectId: pair.subjectId,
          gradeId: pair.gradeId,
          grantedById: adminUserId,
        })),
        skipDuplicates: true,
      });

      await notifyTeacherApplicationDecision(tx, updated);
      return this.mapDetailRecord(tx, updated);
    });

    return { application: detail };
  }

  /**
   * Rejects a `SUBMITTED` Teacher Application with an Admin reason so the
   * applicant can return it to `DRAFT`, revise, and resubmit.
   */
  async rejectApplication(
    adminUserId: string,
    applicationId: string,
    rawBody: unknown,
  ): Promise<AdminTeacherApplicationDetailResponse> {
    const input = parseWithZod(rejectTeacherApplicationInputSchema, rawBody);
    const now = this.clock.now();

    const detail = await this.prisma.$transaction(async (tx) => {
      const existing = await this.lockSubmittedApplicationForReview(
        tx,
        applicationId,
        input.submissionNumber,
      );

      const updated = await tx.teacherApplication.update({
        where: { id: existing.id },
        data: {
          status: TeacherApplicationStatus.REJECTED,
          phoneVerified: false,
          phoneVerifiedAt: null,
          reviewedAt: now,
          reviewedById: adminUserId,
          rejectionReason: input.reason,
        },
        include: ADMIN_APPLICATION_INCLUDE,
      });

      await notifyTeacherApplicationDecision(tx, updated);
      return this.mapDetailRecord(tx, updated);
    });

    return { application: detail };
  }
}
