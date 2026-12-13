import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  COURSE_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
  createCourseDraftInputSchema,
  updateCourseDraftInputSchema,
  type PermittedSubjectOfferingItem,
  type TeacherCourseDetailResponse,
  type TeacherCourseMutationResponse,
  type TeacherCoursesResponse,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { parseWithZod } from '../common/zod-validation';
import {
  CourseStatus,
  TeacherApplicationStatus,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  COURSE_INCLUDE,
  PERMITTED_SUBJECT_OFFERING_INCLUDE,
  PERMITTED_SUBJECT_OFFERING_ORDER_BY,
  lockTeacherUserForUpdate,
  toPermittedSubjectOfferingItem,
  toTeacherCourse,
  type CoursesDbClient,
} from './courses.mapper';

@Injectable()
export class TeacherCoursesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private async assertApprovedTeacherInDb(
    db: CoursesDbClient,
    teacherId: string,
  ): Promise<void> {
    const application = await db.teacherApplication.findUnique({
      where: { userId: teacherId },
      select: { status: true },
    });

    if (
      !application ||
      application.status !== TeacherApplicationStatus.APPROVED
    ) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
        message:
          'يتطلب إنشاء الكورسات وإدارتها موافقة الإدارة على طلب انضمام المعلم أولاً.',
      });
    }
  }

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

  /**
   * Lists the authenticated approved Teacher's owned Courses and currently permitted Subject Offerings.
   */
  async listCourses(teacherId: string): Promise<TeacherCoursesResponse> {
    const [, courses, permittedOfferings] = await Promise.all([
      this.assertApprovedTeacherInDb(this.prisma, teacherId),
      this.prisma.course.findMany({
        where: { teacherId },
        include: COURSE_INCLUDE,
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      }),
      this.findPermittedOfferings(this.prisma, teacherId),
    ]);

    return {
      courses: courses.map(toTeacherCourse),
      permittedOfferings,
    };
  }

  /**
   * Loads a single owned Course alongside the Teacher's currently permitted Subject Offerings.
   */
  async getCourse(
    teacherId: string,
    courseId: string,
  ): Promise<TeacherCourseDetailResponse> {
    const [, course, permittedOfferings] = await Promise.all([
      this.assertApprovedTeacherInDb(this.prisma, teacherId),
      this.prisma.course.findFirst({
        where: { id: courseId, teacherId },
        include: COURSE_INCLUDE,
      }),
      this.findPermittedOfferings(this.prisma, teacherId),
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
    };
  }

  /**
   * Creates a new `DRAFT` Course for a valid `SubjectOffering` covered by the Teacher's current `TeachingPermission`.
   */
  async createDraft(
    teacherId: string,
    rawBody: unknown,
  ): Promise<TeacherCourseMutationResponse> {
    const input = parseWithZod(createCourseDraftInputSchema, rawBody);
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      await lockTeacherUserForUpdate(tx, teacherId);
      await this.assertApprovedTeacherInDb(tx, teacherId);
      await this.assertPermittedOffering(
        tx,
        teacherId,
        input.subjectOfferingId,
      );

      const created = await tx.course.create({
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

      return {
        course: toTeacherCourse(created),
      };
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
      await this.assertApprovedTeacherInDb(tx, teacherId);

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
}
