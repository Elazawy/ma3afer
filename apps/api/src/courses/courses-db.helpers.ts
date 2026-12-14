import { ForbiddenException } from '@nestjs/common';
import { TEACHER_APPLICATION_ERROR_CODES } from '@ma3afer/shared';
import {
  TeacherApplicationStatus,
  type Prisma,
} from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

export type CoursesDbClient = PrismaService | Prisma.TransactionClient;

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
