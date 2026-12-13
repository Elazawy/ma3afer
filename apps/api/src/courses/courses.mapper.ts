import type {
  PermittedSubjectOfferingItem,
  TeacherCourse,
} from '@ma3afer/shared';
import type { Prisma } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

export const PERMITTED_SUBJECT_OFFERING_INCLUDE = {
  subject: true,
  grade: true,
  track: true,
} satisfies Prisma.SubjectOfferingInclude;

export const PERMITTED_SUBJECT_OFFERING_ORDER_BY = [
  { grade: { sortOrder: 'asc' } },
  { gradeTrack: { sortOrder: 'asc' } },
  { sortOrder: 'asc' },
  { subject: { sortOrder: 'asc' } },
  { subject: { nameAr: 'asc' } },
] satisfies Prisma.SubjectOfferingOrderByWithRelationInput[];

export const COURSE_INCLUDE = {
  subjectOffering: {
    include: PERMITTED_SUBJECT_OFFERING_INCLUDE,
  },
} satisfies Prisma.CourseInclude;

export type PermittedSubjectOfferingRecord = Prisma.SubjectOfferingGetPayload<{
  include: typeof PERMITTED_SUBJECT_OFFERING_INCLUDE;
}>;

export type CourseRecord = Prisma.CourseGetPayload<{
  include: typeof COURSE_INCLUDE;
}>;

export type CoursesDbClient = PrismaService | Prisma.TransactionClient;

/**
 * Acquires a row-level lock on the Teacher's User row to serialize permission checks and Course writes.
 */
export async function lockTeacherUserForUpdate(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
}

export function toPermittedSubjectOfferingItem(
  record: PermittedSubjectOfferingRecord,
): PermittedSubjectOfferingItem {
  return {
    id: record.id,
    subjectId: record.subjectId,
    gradeId: record.gradeId,
    trackId: record.trackId,
    subject: {
      id: record.subject.id,
      slug: record.subject.slug,
      nameAr: record.subject.nameAr,
      sortOrder: record.subject.sortOrder,
    },
    grade: {
      id: record.grade.id,
      slug: record.grade.slug,
      nameAr: record.grade.nameAr,
      sortOrder: record.grade.sortOrder,
    },
    track: {
      id: record.track.id,
      slug: record.track.slug,
      nameAr: record.track.nameAr,
      system: record.track.system,
      sortOrder: record.track.sortOrder,
    },
  };
}

export function toTeacherCourse(record: CourseRecord): TeacherCourse {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    academicYear: record.academicYear,
    status: record.status,
    subjectOfferingId: record.subjectOfferingId,
    subjectOffering: toPermittedSubjectOfferingItem(record.subjectOffering),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
