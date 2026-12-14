import type {
  CourseLecture,
  CourseSection,
  PermittedSubjectOfferingItem,
  TeacherCourse,
} from '@ma3afer/shared';
import type { Prisma } from '../generated/prisma/client';
import type { CoursesDbClient } from './courses-db.helpers';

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

export const COURSE_SECTION_INCLUDE = {
  lectures: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  },
} satisfies Prisma.SectionInclude;

export const COURSE_DETAIL_INCLUDE = {
  ...COURSE_INCLUDE,
  sections: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: COURSE_SECTION_INCLUDE,
  },
} satisfies Prisma.CourseInclude;

export type PermittedSubjectOfferingRecord = Prisma.SubjectOfferingGetPayload<{
  include: typeof PERMITTED_SUBJECT_OFFERING_INCLUDE;
}>;

export type CourseRecord = Prisma.CourseGetPayload<{
  include: typeof COURSE_INCLUDE;
}>;

export type CourseLectureRecord = Prisma.LectureGetPayload<
  Record<string, never>
>;

export type CourseSectionRecord = Prisma.SectionGetPayload<{
  include: typeof COURSE_SECTION_INCLUDE;
}>;

export type CourseDetailRecord = Prisma.CourseGetPayload<{
  include: typeof COURSE_DETAIL_INCLUDE;
}>;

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

export function toCourseLecture(record: CourseLectureRecord): CourseLecture {
  return {
    id: record.id,
    sectionId: record.sectionId,
    title: record.title,
    isFree: record.isFree,
    pricePiasters: record.pricePiasters,
    sortOrder: record.sortOrder,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toCourseSection(record: CourseSectionRecord): CourseSection {
  return {
    id: record.id,
    courseId: record.courseId,
    title: record.title,
    sortOrder: record.sortOrder,
    lectures: record.lectures.map(toCourseLecture),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/**
 * Loads the ordered Sections and nested ordered Lectures for a Course.
 */
export async function loadOrderedCourseSections(
  db: CoursesDbClient,
  courseId: string,
): Promise<CourseSection[]> {
  const sections = await db.section.findMany({
    where: { courseId },
    include: COURSE_SECTION_INCLUDE,
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  return sections.map(toCourseSection);
}
