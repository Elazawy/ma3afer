import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  COURSE_ERROR_CODES,
  COURSE_OUTLINE_ERROR_CODES,
  adminUnpublishReasonInputSchema,
  listAdminCoursesQuerySchema,
  rejectCourseInputSchema,
  type AdminCourseDetailResponse,
  type AdminCourseListResponse,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { parseWithZod } from '../common/zod-validation';
import {
  CourseStatus,
  UserRole,
  type Prisma,
} from '../generated/prisma/client';
import { recordFirstPublicationAndNotifyStudents } from '../notifications/notify';
import { PrismaService } from '../prisma/prisma.service';
import {
  countDistinctAdminApprovedCourses,
  lockTeacherUserForUpdate,
  type CoursesDbClient,
} from './courses-db.helpers';
import {
  ADMIN_COURSE_DETAIL_INCLUDE,
  ADMIN_COURSE_LIST_INCLUDE,
  toAdminCourseDetail,
  toAdminCourseSummary,
  type AdminCourseDetailRecord,
} from './courses.mapper';

@Injectable()
export class AdminCoursesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private async lockNonDraftCourseForModeration(
    tx: Prisma.TransactionClient,
    courseId: string,
  ) {
    const lookup = await tx.course.findFirst({
      where: {
        id: courseId,
        status: { not: CourseStatus.DRAFT },
      },
      select: { id: true, teacherId: true },
    });
    if (!lookup) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
        message: 'الكورس المطلوب غير موجود.',
      });
    }

    // Lock the Teacher's User row first to match TeacherCoursesService lock order and prevent deadlocks.
    await lockTeacherUserForUpdate(tx, lookup.teacherId);

    const existing = await tx.course.findFirst({
      where: {
        id: courseId,
        status: { not: CourseStatus.DRAFT },
      },
      select: {
        id: true,
        teacherId: true,
        status: true,
        adminApprovedAt: true,
        adminApprovedById: true,
      },
    });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
        message: 'الكورس المطلوب غير موجود.',
      });
    }

    return existing;
  }

  private assertExpectedStatus(
    actualStatus: CourseStatus,
    expectedStatus: CourseStatus,
    message: string,
  ): void {
    if (actualStatus !== expectedStatus) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: COURSE_ERROR_CODES.COURSE_INVALID_STATUS_TRANSITION,
        message,
      });
    }
  }

  private async buildDetailResponse(
    db: CoursesDbClient,
    record: AdminCourseDetailRecord,
  ): Promise<AdminCourseDetailResponse> {
    const approvedCount = await countDistinctAdminApprovedCourses(
      db,
      record.teacherId,
    );
    return {
      course: toAdminCourseDetail(record, approvedCount),
    };
  }

  /**
   * Lists non-draft Courses (`IN_REVIEW | PUBLISHED | REJECTED | UNPUBLISHED`)
   * with live status counts and each Teacher's distinct Admin-approved Course count.
   */
  async listCourses(rawQuery: unknown): Promise<AdminCourseListResponse> {
    const query = parseWithZod(listAdminCoursesQuerySchema, rawQuery);

    const [groupedCounts, courses] = await Promise.all([
      this.prisma.course.groupBy({
        by: ['status'],
        where: {
          status: { not: CourseStatus.DRAFT },
        },
        _count: { _all: true },
      }),
      this.prisma.course.findMany({
        where: {
          status: query.status ?? { not: CourseStatus.DRAFT },
        },
        include: ADMIN_COURSE_LIST_INCLUDE,
        orderBy: [{ submittedAt: 'desc' }, { updatedAt: 'desc' }],
      }),
    ]);

    const counts = {
      inReview: 0,
      published: 0,
      rejected: 0,
      unpublished: 0,
    };
    for (const row of groupedCounts) {
      if (row.status === CourseStatus.IN_REVIEW) {
        counts.inReview = row._count._all;
      } else if (row.status === CourseStatus.PUBLISHED) {
        counts.published = row._count._all;
      } else if (row.status === CourseStatus.REJECTED) {
        counts.rejected = row._count._all;
      } else if (row.status === CourseStatus.UNPUBLISHED) {
        counts.unpublished = row._count._all;
      }
    }

    const teacherIds = [...new Set(courses.map((course) => course.teacherId))];
    const approvedRows =
      teacherIds.length > 0
        ? await this.prisma.course.groupBy({
            by: ['teacherId'],
            where: {
              teacherId: { in: teacherIds },
              adminApprovedAt: { not: null },
            },
            _count: { _all: true },
          })
        : [];

    const approvedByTeacher = new Map(
      approvedRows.map((row) => [row.teacherId, row._count._all]),
    );

    return {
      courses: courses.map((course) =>
        toAdminCourseSummary(
          course,
          approvedByTeacher.get(course.teacherId) ?? 0,
        ),
      ),
      counts,
    };
  }

  /**
   * Returns full review details and ordered outline for a non-draft Course (Admin).
   */
  async getCourseDetail(courseId: string): Promise<AdminCourseDetailResponse> {
    const course = await this.prisma.course.findFirst({
      where: {
        id: courseId,
        status: { not: CourseStatus.DRAFT },
      },
      include: ADMIN_COURSE_DETAIL_INCLUDE,
    });
    if (!course) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
        message: 'الكورس المطلوب غير موجود.',
      });
    }

    return this.buildDetailResponse(this.prisma, course);
  }

  /**
   * Approves an `IN_REVIEW` Course and transitions it to `PUBLISHED`.
   * Records `adminApprovedAt` at most once on the Course so repeated approvals never inflate the Teacher's count.
   */
  async approveCourse(
    adminUserId: string,
    courseId: string,
  ): Promise<AdminCourseDetailResponse> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.lockNonDraftCourseForModeration(tx, courseId);
      this.assertExpectedStatus(
        existing.status,
        CourseStatus.IN_REVIEW,
        'يمكن اعتماد الكورسات قيد المراجعة فقط.',
      );

      const now = this.clock.now();
      const updated = await tx.course.update({
        where: { id: existing.id },
        data: {
          status: CourseStatus.PUBLISHED,
          reviewedAt: now,
          reviewedById: adminUserId,
          rejectionReason: null,
          adminApprovedAt: existing.adminApprovedAt ?? now,
          adminApprovedById: existing.adminApprovedById ?? adminUserId,
          publishedAt: now,
          unpublishedAt: null,
          unpublishedById: null,
          unpublishedByRole: null,
          unpublishReason: null,
          updatedAt: now,
        },
        include: ADMIN_COURSE_DETAIL_INCLUDE,
      });

      await recordFirstPublicationAndNotifyStudents(tx, updated, now);
      return this.buildDetailResponse(tx, updated);
    });
  }

  /**
   * Rejects an `IN_REVIEW` Course with feedback so the Teacher can return it to `DRAFT`, revise, and resubmit.
   */
  async rejectCourse(
    adminUserId: string,
    courseId: string,
    rawBody: unknown,
  ): Promise<AdminCourseDetailResponse> {
    const input = parseWithZod(rejectCourseInputSchema, rawBody);
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      const existing = await this.lockNonDraftCourseForModeration(tx, courseId);
      this.assertExpectedStatus(
        existing.status,
        CourseStatus.IN_REVIEW,
        'يمكن رفض الكورسات قيد المراجعة فقط.',
      );

      const updated = await tx.course.update({
        where: { id: existing.id },
        data: {
          status: CourseStatus.REJECTED,
          reviewedAt: now,
          reviewedById: adminUserId,
          rejectionReason: input.reason,
          updatedAt: now,
        },
        include: ADMIN_COURSE_DETAIL_INCLUDE,
      });

      return this.buildDetailResponse(tx, updated);
    });
  }

  /**
   * Unpublishes any `PUBLISHED` Course as an Admin moderation override.
   */
  async unpublishCourse(
    adminUserId: string,
    courseId: string,
    rawBody: unknown,
  ): Promise<AdminCourseDetailResponse> {
    const input = parseWithZod(adminUnpublishReasonInputSchema, rawBody ?? {});
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      const existing = await this.lockNonDraftCourseForModeration(tx, courseId);
      this.assertExpectedStatus(
        existing.status,
        CourseStatus.PUBLISHED,
        'يمكن إيقاف نشر الكورس المنشور فقط.',
      );

      const updated = await tx.course.update({
        where: { id: existing.id },
        data: {
          status: CourseStatus.UNPUBLISHED,
          unpublishedAt: now,
          unpublishedById: adminUserId,
          unpublishedByRole: UserRole.ADMIN,
          unpublishReason: input.reason ?? null,
          updatedAt: now,
        },
        include: ADMIN_COURSE_DETAIL_INCLUDE,
      });

      return this.buildDetailResponse(tx, updated);
    });
  }

  /**
   * Republishes an `UNPUBLISHED` Course as an Admin without modifying its approval history.
   */
  async republishCourse(courseId: string): Promise<AdminCourseDetailResponse> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.lockNonDraftCourseForModeration(tx, courseId);
      this.assertExpectedStatus(
        existing.status,
        CourseStatus.UNPUBLISHED,
        'يمكن إعادة نشر الكورس غير المنشور فقط.',
      );

      const now = this.clock.now();
      const updated = await tx.course.update({
        where: { id: existing.id },
        data: {
          status: CourseStatus.PUBLISHED,
          publishedAt: now,
          unpublishedAt: null,
          unpublishedById: null,
          unpublishedByRole: null,
          unpublishReason: null,
          updatedAt: now,
        },
        include: ADMIN_COURSE_DETAIL_INCLUDE,
      });

      await recordFirstPublicationAndNotifyStudents(tx, updated, now);
      return this.buildDetailResponse(tx, updated);
    });
  }

  private async setLecturePublication(params: {
    courseId: string;
    lectureId: string;
    isPublished: boolean;
    adminUserId?: string;
    reason?: string | null;
  }): Promise<AdminCourseDetailResponse> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockNonDraftCourseForModeration(tx, params.courseId);

      const lecture = await tx.lecture.findFirst({
        where: {
          id: params.lectureId,
          section: { courseId: params.courseId },
        },
        select: { id: true, isPublished: true },
      });
      if (!lecture) {
        throw new NotFoundException({
          statusCode: 404,
          error: 'Not Found',
          code: COURSE_OUTLINE_ERROR_CODES.LECTURE_NOT_FOUND,
          message: 'المحاضرة المطلوبة غير موجودة في هذا الكورس.',
        });
      }

      if (lecture.isPublished === params.isPublished) {
        throw new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          code: params.isPublished
            ? COURSE_ERROR_CODES.LECTURE_ALREADY_PUBLISHED
            : COURSE_ERROR_CODES.LECTURE_ALREADY_UNPUBLISHED,
          message: params.isPublished
            ? 'هذه المحاضرة منشورة بالفعل.'
            : 'نشر هذه المحاضرة موقوف بالفعل.',
        });
      }

      const now = this.clock.now();
      await tx.lecture.update({
        where: { id: lecture.id },
        data: params.isPublished
          ? {
              isPublished: true,
              unpublishedAt: null,
              unpublishedById: null,
              unpublishReason: null,
              updatedAt: now,
            }
          : {
              isPublished: false,
              unpublishedAt: now,
              unpublishedById: params.adminUserId ?? null,
              unpublishReason: params.reason ?? null,
              updatedAt: now,
            },
      });

      const updatedCourse = await tx.course.update({
        where: { id: params.courseId },
        data: { updatedAt: now },
        include: ADMIN_COURSE_DETAIL_INCLUDE,
      });

      if (params.isPublished) {
        await recordFirstPublicationAndNotifyStudents(
          tx,
          updatedCourse,
          now,
          lecture.id,
        );
      }
      return this.buildDetailResponse(tx, updatedCourse);
    });
  }

  /**
   * Unpublishes an individual Lecture inside a non-draft Course as an Admin moderation override.
   */
  async unpublishLecture(
    adminUserId: string,
    courseId: string,
    lectureId: string,
    rawBody: unknown,
  ): Promise<AdminCourseDetailResponse> {
    const input = parseWithZod(adminUnpublishReasonInputSchema, rawBody ?? {});
    return this.setLecturePublication({
      courseId,
      lectureId,
      isPublished: false,
      adminUserId,
      reason: input.reason ?? null,
    });
  }

  /**
   * Restores publication of an Admin-unpublished individual Lecture inside a non-draft Course.
   */
  async republishLecture(
    courseId: string,
    lectureId: string,
  ): Promise<AdminCourseDetailResponse> {
    return this.setLecturePublication({
      courseId,
      lectureId,
      isPublished: true,
    });
  }
}
