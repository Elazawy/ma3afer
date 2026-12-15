import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  COURSE_ERROR_CODES,
  COURSE_OUTLINE_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
} from '@ma3afer/shared';
import {
  CourseStatus,
  Prisma,
  TeacherApplicationStatus,
} from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

export type CoursesDbClient = PrismaService | Prisma.TransactionClient;

/**
 * Returns whether a Prisma error is a unique constraint violation (`P2002`).
 */
export function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * Verifies that the caller holds an `APPROVED` Teacher Application.
 */
export async function assertApprovedTeacherInDb(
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

/**
 * Acquires a row-level lock on the Teacher's User row to serialize permission checks and Course writes.
 */
export async function lockTeacherUserForUpdate(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
}

/**
 * Acquires a row-level lock on an owned Course row to serialize outline ordering and writes.
 */
export async function lockOwnedCourseForUpdate(
  tx: Prisma.TransactionClient,
  courseId: string,
  teacherId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT id FROM courses WHERE id = ${courseId}::uuid AND teacher_id = ${teacherId}::uuid FOR UPDATE`;
}

/**
 * Verifies that the caller is an approved Teacher owning the Course -> Section -> Lecture hierarchy,
 * optionally requiring the Course to remain in `DRAFT` status.
 */
export async function assertOwnedLectureHierarchy(
  db: CoursesDbClient,
  params: {
    teacherId: string;
    courseId: string;
    sectionId: string;
    lectureId: string;
    requireDraft: boolean;
    notEditableMessage?: string;
  },
): Promise<void> {
  await assertApprovedTeacherInDb(db, params.teacherId);

  const course = await db.course.findFirst({
    where: { id: params.courseId, teacherId: params.teacherId },
    select: { id: true, status: true },
  });
  if (!course) {
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
      message: 'الكورس المطلوب غير موجود.',
    });
  }

  if (params.requireDraft && course.status !== CourseStatus.DRAFT) {
    throw new ConflictException({
      statusCode: 409,
      error: 'Conflict',
      code: COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
      message:
        params.notEditableMessage ??
        'لا يمكن تعديل عناصر المحاضرة بعد خروج الكورس من حالة المسودة.',
    });
  }

  const section = await db.section.findFirst({
    where: { id: params.sectionId, courseId: params.courseId },
    select: { id: true },
  });
  if (!section) {
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code: COURSE_OUTLINE_ERROR_CODES.SECTION_NOT_FOUND,
      message: 'الوحدة الدراسية المطلوبة غير موجودة في هذا الكورس.',
    });
  }

  const lecture = await db.lecture.findFirst({
    where: { id: params.lectureId, sectionId: params.sectionId },
    select: { id: true },
  });
  if (!lecture) {
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code: COURSE_OUTLINE_ERROR_CODES.LECTURE_NOT_FOUND,
      message: 'المحاضرة المطلوبة غير موجودة في هذه الوحدة.',
    });
  }
}

/**
 * Acquires a row-level lock on an owned Course and asserts the full Lecture hierarchy is in `DRAFT` status.
 */
export async function lockOwnedDraftLectureHierarchy(
  tx: Prisma.TransactionClient,
  teacherId: string,
  courseId: string,
  sectionId: string,
  lectureId: string,
): Promise<void> {
  await lockOwnedCourseForUpdate(tx, courseId, teacherId);
  await assertOwnedLectureHierarchy(tx, {
    teacherId,
    courseId,
    sectionId,
    lectureId,
    requireDraft: true,
  });
}

/**
 * Counts how many distinct Courses by a Teacher have been explicitly approved by an Admin.
 */
export async function countDistinctAdminApprovedCourses(
  db: CoursesDbClient,
  teacherId: string,
): Promise<number> {
  return db.course.count({
    where: {
      teacherId,
      adminApprovedAt: { not: null },
    },
  });
}
