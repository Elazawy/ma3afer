import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD,
  COURSE_ERROR_CODES,
  cloneCourseInputSchema,
  teacherEditorLimits,
  createCourseDraftInputSchema,
  updateCourseDraftInputSchema,
  type CreateCourseDraftInput,
  type PermittedSubjectOfferingItem,
  type TeacherCourseMutationResponse,
  type TeacherCoursesResponse,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { parseWithZod } from '../common/zod-validation';
import {
  CourseStatus,
  UserRole,
  type Prisma,
} from '../generated/prisma/client';
import { courseEntitlements } from '../ledger/entitlements';
import { recordFirstPublicationAndNotifyStudents } from '../notifications/notify';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertApprovedTeacherInDb,
  countDistinctAdminApprovedCourses,
  lockOwnedCourseForUpdate,
  lockTeacherUserForUpdate,
  type CoursesDbClient,
} from './courses-db.helpers';
import {
  COURSE_DETAIL_INCLUDE,
  COURSE_PACKAGES,
  toCoursePackage,
  COURSE_INCLUDE,
  PERMITTED_SUBJECT_OFFERING_INCLUDE,
  PERMITTED_SUBJECT_OFFERING_ORDER_BY,
  toCourseSection,
  toPermittedSubjectOfferingItem,
  toTeacherCourse,
} from './courses.mapper';
import { contentLimitsQuery, lockContentLimits } from './platform-settings';
import { cloneCourseOutline } from './clone-course-outline';
import { readStudentReport, type ReportScope } from './student-report';

@Injectable()
export class TeacherCoursesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private async findPermittedOfferings(
    db: CoursesDbClient,
    teacherId: string,
  ): Promise<PermittedSubjectOfferingItem[]> {
    const permissions = await db.teachingPermission.findMany({
      where: { teacherId },
      select: { subjectId: true, gradeId: true },
    });

    if (permissions.length === 0) {
      return [];
    }

    const offerings = await db.subjectOffering.findMany({
      where: {
        OR: permissions.map((permission) => ({
          subjectId: permission.subjectId,
          gradeId: permission.gradeId,
        })),
      },
      include: PERMITTED_SUBJECT_OFFERING_INCLUDE,
      orderBy: PERMITTED_SUBJECT_OFFERING_ORDER_BY,
    });

    return offerings.map(toPermittedSubjectOfferingItem);
  }

  private async assertPermittedOffering(
    db: CoursesDbClient,
    teacherId: string,
    subjectOfferingId: string,
  ): Promise<void> {
    const offering = await db.subjectOffering.findUnique({
      where: { id: subjectOfferingId },
      select: { id: true, subjectId: true, gradeId: true },
    });

    if (!offering) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        code: COURSE_ERROR_CODES.INVALID_SUBJECT_OFFERING,
        message: 'مقرر المادة المحدد غير موجود في الكتالوج الدراسي.',
      });
    }

    const permission = await db.teachingPermission.findUnique({
      where: {
        teacherId_subjectId_gradeId: {
          teacherId,
          subjectId: offering.subjectId,
          gradeId: offering.gradeId,
        },
      },
      select: { id: true },
    });

    if (!permission) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: COURSE_ERROR_CODES.TEACHING_PERMISSION_REQUIRED,
        message: 'لا تمتلك صلاحية تدريس معتمدة لهذه المادة وهذا الصف الدراسي.',
      });
    }
  }

  private async lockOwnedCourseWithStatus(
    tx: Prisma.TransactionClient,
    teacherId: string,
    courseId: string,
    expectedStatus: CourseStatus,
    invalidStatusMessage: string,
  ) {
    await lockTeacherUserForUpdate(tx, teacherId);
    await assertApprovedTeacherInDb(tx, teacherId);

    const existing = await tx.course.findFirst({
      where: { id: courseId, teacherId },
      select: {
        id: true,
        status: true,
        subjectOfferingId: true,
        unpublishedByRole: true,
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

    if (existing.status !== expectedStatus) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: COURSE_ERROR_CODES.COURSE_INVALID_STATUS_TRANSITION,
        message: invalidStatusMessage,
      });
    }

    return existing;
  }

  /**
   * Lists the authenticated approved Teacher's owned Courses and currently permitted Subject Offerings.
   */
  async listCourses(teacherId: string): Promise<TeacherCoursesResponse> {
    const [, courses, permittedOfferings, approvedCoursesCount] =
      await Promise.all([
        assertApprovedTeacherInDb(this.prisma, teacherId),
        this.prisma.course.findMany({
          where: { teacherId },
          include: COURSE_INCLUDE,
          orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
        }),
        this.findPermittedOfferings(this.prisma, teacherId),
        countDistinctAdminApprovedCourses(this.prisma, teacherId),
      ]);

    return {
      courses: courses.map(toTeacherCourse),
      permittedOfferings,
      approvedCoursesCount,
    };
  }

  /**
   * Loads a single owned Course alongside its ordered outline, minimum Lecture price setting,
   * and the Teacher's currently permitted Subject Offerings.
   */
  async getCourse(teacherId: string, courseId: string) {
    const [, course, permittedOfferings, limits, approvedCoursesCount] =
      await Promise.all([
        assertApprovedTeacherInDb(this.prisma, teacherId),
        this.prisma.course.findFirst({
          where: { id: courseId, teacherId },
          include: { ...COURSE_DETAIL_INCLUDE, packages: COURSE_PACKAGES },
        }),
        this.findPermittedOfferings(this.prisma, teacherId),
        this.prisma.platformSetting.findUniqueOrThrow(contentLimitsQuery),
        countDistinctAdminApprovedCourses(this.prisma, teacherId),
      ]);

    if (!course) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
        message: 'الكورس المطلوب غير موجود.',
      });
    }

    return {
      course: toTeacherCourse(course),
      permittedOfferings,
      sections: course.sections.map(toCourseSection),
      packages: course.packages.map(toCoursePackage),
      ...teacherEditorLimits(limits),
      approvedCoursesCount,
    };
  }

  studentReport(scope: ReportScope) {
    return this.prisma.$transaction(
      (tx) => readStudentReport(tx, this.clock.now(), scope),
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async listStudents(teacherId: string, courseId: string, packageId?: string) {
    const course = await this.prisma.course.findFirst({
      where: {
        id: courseId,
        teacherId,
        packages: packageId ? { some: { id: packageId } } : undefined,
      },
      select: { status: true },
    });
    if (!course) {
      throw new NotFoundException('الكورس أو الباقة غير موجودة.');
    }
    if (course.status !== CourseStatus.PUBLISHED) {
      return { count: 0, students: [] };
    }

    const students = await this.prisma.studentProfile.findMany({
      where: {
        entitlements: {
          some: {
            ...courseEntitlements(courseId, this.clock.now()),
            packageId,
          },
        },
      },
      select: { id: true, fullNameAr: true },
      orderBy: [{ fullNameAr: 'asc' }, { id: 'asc' }],
    });
    return { count: students.length, students };
  }

  /**
   * Creates a new `DRAFT` Course for a valid `SubjectOffering` covered by the Teacher's current `TeachingPermission`.
   */
  async createDraft(
    teacherId: string,
    rawBody: unknown,
  ): Promise<TeacherCourseMutationResponse> {
    const input = parseWithZod(createCourseDraftInputSchema, rawBody);
    return this.prisma.$transaction(async (tx) => {
      await lockTeacherUserForUpdate(tx, teacherId);
      await assertApprovedTeacherInDb(tx, teacherId);
      const draft = await this.insertDraft(tx, teacherId, input);
      return { course: toTeacherCourse(draft) };
    });
  }

  private async insertDraft(
    tx: Prisma.TransactionClient,
    teacherId: string,
    input: CreateCourseDraftInput,
  ) {
    await this.assertPermittedOffering(tx, teacherId, input.subjectOfferingId);
    const now = this.clock.now();
    return tx.course.create({
      data: {
        teacherId,
        subjectOfferingId: input.subjectOfferingId,
        academicYear: input.academicYear,
        title: input.title,
        description: input.description ?? null,
        status: CourseStatus.DRAFT,
        createdAt: now,
        updatedAt: now,
      },
      include: COURSE_INCLUDE,
    });
  }

  async cloneCourse(
    teacherId: string,
    courseId: string,
    rawBody: unknown,
  ): Promise<TeacherCourseMutationResponse> {
    const { academicYear } = parseWithZod(cloneCourseInputSchema, rawBody);
    return this.prisma.$transaction(async (tx) => {
      await lockTeacherUserForUpdate(tx, teacherId);
      await assertApprovedTeacherInDb(tx, teacherId);
      await lockOwnedCourseForUpdate(tx, courseId, teacherId);
      const source = await tx.course.findFirst({
        where: { id: courseId, teacherId },
      });
      if (!source)
        throw new NotFoundException({
          statusCode: 404,
          error: 'Not Found',
          code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
          message: 'الكورس المطلوب غير موجود.',
        });
      if (academicYear <= source.academicYear) {
        throw new BadRequestException(
          'اختر عامًا دراسيًا بعد عام الكورس الأصلي.',
        );
      }
      const draft = await this.insertDraft(tx, teacherId, {
        academicYear,
        title: source.title,
        description: source.description,
        subjectOfferingId: source.subjectOfferingId,
      });
      await cloneCourseOutline(tx, courseId, draft.id);
      return { course: toTeacherCourse(draft) };
    });
  }

  /**
   * Updates an owned `DRAFT` Course; validates `TeachingPermission` whenever changing `subjectOfferingId`.
   */
  async updateDraft(
    teacherId: string,
    courseId: string,
    rawBody: unknown,
  ): Promise<TeacherCourseMutationResponse> {
    const input = parseWithZod(updateCourseDraftInputSchema, rawBody);
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      await lockTeacherUserForUpdate(tx, teacherId);
      await assertApprovedTeacherInDb(tx, teacherId);

      const existing = await tx.course.findFirst({
        where: { id: courseId, teacherId },
        select: { id: true, status: true, subjectOfferingId: true },
      });

      if (!existing) {
        throw new NotFoundException({
          statusCode: 404,
          error: 'Not Found',
          code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
          message: 'الكورس المطلوب غير موجود.',
        });
      }

      if (existing.status !== CourseStatus.DRAFT) {
        throw new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          code: COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
          message: 'لا يمكن تعديل بيانات الكورس بعد خروجه من حالة المسودة.',
        });
      }

      if (
        input.subjectOfferingId !== undefined &&
        input.subjectOfferingId !== existing.subjectOfferingId
      ) {
        await this.assertPermittedOffering(
          tx,
          teacherId,
          input.subjectOfferingId,
        );
      }

      const updated = await tx.course.update({
        where: { id: existing.id },
        data: {
          ...(input.subjectOfferingId !== undefined
            ? { subjectOfferingId: input.subjectOfferingId }
            : {}),
          ...(input.academicYear !== undefined
            ? { academicYear: input.academicYear }
            : {}),
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          updatedAt: now,
        },
        include: COURSE_INCLUDE,
      });

      return {
        course: toTeacherCourse(updated),
      };
    });
  }

  /**
   * Submits an owned `DRAFT` Course: moves it to `IN_REVIEW` while the Teacher has fewer than
   * 3 distinct Admin-approved Courses, or publishes it immediately once that threshold is met.
   */
  async submitCourse(
    teacherId: string,
    courseId: string,
  ): Promise<TeacherCourseMutationResponse> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.lockOwnedCourseWithStatus(
        tx,
        teacherId,
        courseId,
        CourseStatus.DRAFT,
        'يمكن إرسال الكورس للمراجعة أو النشر من حالة المسودة فقط.',
      );

      // A draft (including a clone) may still carry prices from before a raise.
      const { minPricePiasters } = await lockContentLimits(tx);
      const belowMinimum = { pricePiasters: { lt: minPricePiasters } };
      const underpriced = await tx.course.findFirst({
        where: {
          id: courseId,
          OR: [
            {
              sections: {
                some: {
                  lectures: { some: { isFree: false, ...belowMinimum } },
                },
              },
            },
            { packages: { some: belowMinimum } },
          ],
        },
        select: { id: true },
      });
      if (underpriced) {
        throw new ConflictException({
          statusCode: 409,
          code: COURSE_ERROR_CODES.COURSE_PRICE_BELOW_MINIMUM,
          message: 'راجع أسعار المحاضرات والباقات قبل إرسال الكورس.',
          minPricePiasters,
        });
      }

      const approvedCount = await countDistinctAdminApprovedCourses(
        tx,
        teacherId,
      );
      const shouldAutoPublish =
        approvedCount >= COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD;

      const now = this.clock.now();
      const updated = await tx.course.update({
        where: { id: existing.id },
        data: shouldAutoPublish
          ? {
              status: CourseStatus.PUBLISHED,
              submittedAt: now,
              reviewedAt: null,
              reviewedById: null,
              rejectionReason: null,
              publishedAt: now,
              unpublishedAt: null,
              unpublishedById: null,
              unpublishedByRole: null,
              unpublishReason: null,
              updatedAt: now,
            }
          : {
              status: CourseStatus.IN_REVIEW,
              submittedAt: now,
              reviewedAt: null,
              reviewedById: null,
              rejectionReason: null,
              updatedAt: now,
            },
        include: COURSE_INCLUDE,
      });

      await recordFirstPublicationAndNotifyStudents(tx, updated, now);
      return {
        course: toTeacherCourse(updated),
      };
    });
  }

  /**
   * Returns an owned `REJECTED` Course back to `DRAFT` so the Teacher can edit and resubmit it,
   * preserving the Admin's rejection feedback for reference.
   */
  async returnToDraft(
    teacherId: string,
    courseId: string,
  ): Promise<TeacherCourseMutationResponse> {
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      const existing = await this.lockOwnedCourseWithStatus(
        tx,
        teacherId,
        courseId,
        CourseStatus.REJECTED,
        'يمكن إرجاع الكورس إلى المسودة للتعديل من حالة الرفض فقط.',
      );

      const updated = await tx.course.update({
        where: { id: existing.id },
        data: {
          status: CourseStatus.DRAFT,
          submittedAt: null,
          updatedAt: now,
        },
        include: COURSE_INCLUDE,
      });

      return {
        course: toTeacherCourse(updated),
      };
    });
  }

  /**
   * Unpublishes an owned `PUBLISHED` Course on the Teacher's own initiative.
   */
  async unpublishCourse(
    teacherId: string,
    courseId: string,
  ): Promise<TeacherCourseMutationResponse> {
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      const existing = await this.lockOwnedCourseWithStatus(
        tx,
        teacherId,
        courseId,
        CourseStatus.PUBLISHED,
        'يمكن إيقاف نشر الكورس المنشور فقط.',
      );

      const updated = await tx.course.update({
        where: { id: existing.id },
        data: {
          status: CourseStatus.UNPUBLISHED,
          unpublishedAt: now,
          unpublishedById: teacherId,
          unpublishedByRole: UserRole.TEACHER,
          unpublishReason: null,
          updatedAt: now,
        },
        include: COURSE_INCLUDE,
      });

      return {
        course: toTeacherCourse(updated),
      };
    });
  }

  /**
   * Republishes an owned `UNPUBLISHED` Course when it was unpublished by the Teacher,
   * blocking republication if an Admin unpublished the Course.
   */
  async republishCourse(
    teacherId: string,
    courseId: string,
  ): Promise<TeacherCourseMutationResponse> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.lockOwnedCourseWithStatus(
        tx,
        teacherId,
        courseId,
        CourseStatus.UNPUBLISHED,
        'يمكن إعادة نشر الكورس غير المنشور فقط.',
      );

      if (existing.unpublishedByRole !== UserRole.TEACHER) {
        throw new ForbiddenException({
          statusCode: 403,
          error: 'Forbidden',
          code: COURSE_ERROR_CODES.COURSE_REPUBLISH_FORBIDDEN,
          message:
            'تم إيقاف نشر هذا الكورس بواسطة الإدارة ولا يمكن للمعلم إعادة نشره.',
        });
      }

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
        include: COURSE_INCLUDE,
      });

      await recordFirstPublicationAndNotifyStudents(tx, updated, now);
      return {
        course: toTeacherCourse(updated),
      };
    });
  }
}
