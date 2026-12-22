import { viewLimitBoundsSchema } from './view-limits.js';
import { accessExpiryBoundsSchema } from './access-expiry.js';
import { z } from 'zod';
import { userRoleSchema } from './auth.js';
import {
  catalogEntityIdSchema,
  gradeSummarySchema,
  listSubjectOfferingsQuerySchema,
  subjectItemSchema,
  trackItemSchema,
} from './catalog.js';
import { coursePackageSchema, courseSectionSchema } from './course-outline.js';

export const COURSE_STATUSES = [
  'DRAFT',
  'IN_REVIEW',
  'PUBLISHED',
  'REJECTED',
  'UNPUBLISHED',
] as const;

export const courseStatusSchema = z.enum(COURSE_STATUSES);
export type CourseStatus = z.infer<typeof courseStatusSchema>;

export const COURSE_ERROR_CODES = {
  COURSE_NOT_FOUND: 'COURSE_NOT_FOUND',
  INVALID_SUBJECT_OFFERING: 'INVALID_SUBJECT_OFFERING',
  TEACHING_PERMISSION_REQUIRED: 'TEACHING_PERMISSION_REQUIRED',
  COURSE_NOT_EDITABLE: 'COURSE_NOT_EDITABLE',
  COURSE_PRICE_BELOW_MINIMUM: 'COURSE_PRICE_BELOW_MINIMUM',
  COURSE_INVALID_STATUS_TRANSITION: 'COURSE_INVALID_STATUS_TRANSITION',
  COURSE_REPUBLISH_FORBIDDEN: 'COURSE_REPUBLISH_FORBIDDEN',
  LECTURE_ALREADY_UNPUBLISHED: 'LECTURE_ALREADY_UNPUBLISHED',
  LECTURE_ALREADY_PUBLISHED: 'LECTURE_ALREADY_PUBLISHED',
} as const;

export type CourseErrorCode =
  (typeof COURSE_ERROR_CODES)[keyof typeof COURSE_ERROR_CODES];

export const MIN_COURSE_TITLE_LENGTH = 3;
export const MAX_COURSE_TITLE_LENGTH = 160;
export const MAX_COURSE_DESCRIPTION_LENGTH = 2000;
export const MIN_ACADEMIC_YEAR_START = 2020;
export const MAX_ACADEMIC_YEAR_START = 2099;

export const COURSE_TITLE_ERROR_AR = `يرجى إدخال عنوان الكورس (من ${MIN_COURSE_TITLE_LENGTH} إلى ${MAX_COURSE_TITLE_LENGTH} حرفاً).`;
export const COURSE_DESCRIPTION_ERROR_AR = `وصف الكورس يجب ألا يتجاوز ${MAX_COURSE_DESCRIPTION_LENGTH} حرفاً.`;
export const ACADEMIC_YEAR_ERROR_AR =
  'يرجى اختيار عام دراسي صالح بصيغة مثل 2026/2027.';

const ACADEMIC_YEAR_PATTERN = /^(\d{4})\/(\d{4})$/;

export const courseIdSchema = catalogEntityIdSchema;

function parseAcademicYearStart(value: string): number | null {
  const trimmed = value.trim();
  const match = ACADEMIC_YEAR_PATTERN.exec(trimmed);
  if (!match) {
    return null;
  }
  const startYear = Number(match[1]);
  const endYear = Number(match[2]);
  if (
    !Number.isInteger(startYear) ||
    !Number.isInteger(endYear) ||
    startYear < MIN_ACADEMIC_YEAR_START ||
    startYear > MAX_ACADEMIC_YEAR_START ||
    endYear !== startYear + 1
  ) {
    return null;
  }
  return startYear;
}

/**
 * Returns whether the given string is a valid consecutive `YYYY/YYYY` Academic Year
 * within `[MIN_ACADEMIC_YEAR_START, MAX_ACADEMIC_YEAR_START]`.
 */
export function isValidAcademicYear(value: string): boolean {
  return parseAcademicYearStart(value) !== null;
}

/**
 * Suggests upcoming Academic Year strings anchored to Egypt's July school-year cycle.
 */
export function getSuggestedAcademicYears(
  referenceDate: Date = new Date(),
  count = 3,
): string[] {
  const utcYear = referenceDate.getUTCFullYear();
  const utcMonth = referenceDate.getUTCMonth();
  const cycleStart = utcMonth >= 6 ? utcYear : utcYear - 1;
  const clampedStart = Math.min(
    MAX_ACADEMIC_YEAR_START,
    Math.max(MIN_ACADEMIC_YEAR_START, cycleStart),
  );

  return academicYearsFrom(clampedStart, count);
}

export function getRolloverAcademicYears(source: string): string[] {
  const start = parseAcademicYearStart(source);
  if (start === null) return [];
  const next = academicYearsFrom(start + 1, 3);
  const upcoming = getSuggestedAcademicYears().filter((year) => year > source);
  return [...new Set([...next, ...upcoming])].sort();
}

function academicYearsFrom(clampedStart: number, count: number) {
  const years: string[] = [];
  for (let offset = 0; offset < count; offset += 1) {
    const start = clampedStart + offset;
    if (start > MAX_ACADEMIC_YEAR_START) {
      break;
    }
    years.push(`${start}/${start + 1}`);
  }
  return years;
}

export const academicYearSchema = z
  .string({ error: ACADEMIC_YEAR_ERROR_AR })
  .transform((value) => value.trim())
  .refine((value) => isValidAcademicYear(value), {
    message: ACADEMIC_YEAR_ERROR_AR,
  });

export const courseTitleSchema = z
  .string({ error: COURSE_TITLE_ERROR_AR })
  .transform((value) => value.trim().replace(/\s+/g, ' '))
  .refine(
    (value) =>
      value.length >= MIN_COURSE_TITLE_LENGTH &&
      value.length <= MAX_COURSE_TITLE_LENGTH,
    { message: COURSE_TITLE_ERROR_AR },
  );

export const courseDescriptionSchema = z
  .union([z.string({ error: COURSE_DESCRIPTION_ERROR_AR }), z.null()], {
    error: COURSE_DESCRIPTION_ERROR_AR,
  })
  .transform((value, ctx): string | null => {
    if (value === null) {
      return null;
    }
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return null;
    }
    if (trimmed.length > MAX_COURSE_DESCRIPTION_LENGTH) {
      ctx.addIssue({
        code: 'custom',
        message: COURSE_DESCRIPTION_ERROR_AR,
      });
      return z.NEVER;
    }
    return trimmed;
  });

export const permittedSubjectOfferingItemSchema = z.object({
  id: z.uuid(),
  subjectId: z.uuid(),
  gradeId: z.uuid(),
  trackId: z.uuid(),
  subject: subjectItemSchema,
  grade: gradeSummarySchema,
  track: trackItemSchema,
});
export type PermittedSubjectOfferingItem = z.infer<
  typeof permittedSubjectOfferingItemSchema
>;

export const teacherCourseSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  academicYear: z.string(),
  status: courseStatusSchema,
  subjectOfferingId: z.uuid(),
  subjectOffering: permittedSubjectOfferingItemSchema,
  submittedAt: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  adminApprovedAt: z.string().nullable(),
  publishedAt: z.string().nullable(),
  unpublishedAt: z.string().nullable(),
  unpublishedByRole: userRoleSchema.nullable(),
  unpublishReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type TeacherCourse = z.infer<typeof teacherCourseSchema>;

export const cloneCourseInputSchema = z.object({
  academicYear: academicYearSchema,
});
export type CloneCourseInput = z.infer<typeof cloneCourseInputSchema>;

export const createCourseDraftInputSchema = z.object({
  subjectOfferingId: catalogEntityIdSchema,
  academicYear: academicYearSchema,
  title: courseTitleSchema,
  description: courseDescriptionSchema.optional(),
});
export type CreateCourseDraftInput = z.infer<
  typeof createCourseDraftInputSchema
>;

export const updateCourseDraftInputSchema = z
  .object({
    subjectOfferingId: catalogEntityIdSchema.optional(),
    academicYear: academicYearSchema.optional(),
    title: courseTitleSchema.optional(),
    description: courseDescriptionSchema.optional(),
  })
  .refine(
    (value) => Object.values(value).some((field) => field !== undefined),
    { message: 'يجب تحديد حقل واحد على الأقل للتحديث.' },
  );
export type UpdateCourseDraftInput = z.infer<
  typeof updateCourseDraftInputSchema
>;

export const teacherCoursesResponseSchema = z.object({
  courses: z.array(teacherCourseSchema),
  permittedOfferings: z.array(permittedSubjectOfferingItemSchema),
  approvedCoursesCount: z.int().min(0),
});
export type TeacherCoursesResponse = z.infer<
  typeof teacherCoursesResponseSchema
>;

export const teacherCourseDetailResponseSchema = z.object({
  viewLimitBounds: viewLimitBoundsSchema.optional(),
  accessExpiryBounds: accessExpiryBoundsSchema.optional(),
  course: teacherCourseSchema,
  permittedOfferings: z.array(permittedSubjectOfferingItemSchema),
  sections: z.array(courseSectionSchema),
  packages: z.array(coursePackageSchema),
  minLecturePricePiasters: z.int().min(1),
  approvedCoursesCount: z.int().min(0),
});
export type TeacherCourseDetailResponse = z.infer<
  typeof teacherCourseDetailResponseSchema
>;

export const teacherCourseStudentsSchema = z.object({
  count: z.int().nonnegative(),
  students: z.array(z.object({ id: z.uuid(), fullNameAr: z.string() })),
});
export type TeacherCourseStudents = z.infer<typeof teacherCourseStudentsSchema>;

const reportItemSchema = z.object({ id: z.uuid(), title: z.string() });
const reportAttemptSchema = z.object({
  number: z.int().positive(),
  correctCount: z.int().nonnegative(),
  questionCount: z.int().positive(),
  passed: z.boolean(),
});
export const teacherStudentReportSchema = z.object({
  studentName: z.string(),
  courseTitle: z.string(),
  packageName: z.string().nullable(),
  lectures: z.array(
    reportItemSchema.extend({
      sectionTitle: z.string(),
      completed: z.boolean(),
      videos: z.array(
        reportItemSchema.extend({
          started: z.boolean(),
          watchedPercent: z.int().min(0).max(100),
        }),
      ),
      quizzes: z.array(
        reportItemSchema.extend({ attempts: z.array(reportAttemptSchema) }),
      ),
    }),
  ),
});
export type TeacherStudentReport = z.infer<typeof teacherStudentReportSchema>;

export const teacherCourseMutationResponseSchema = z.object({
  course: teacherCourseSchema,
});
export type TeacherCourseMutationResponse = z.infer<
  typeof teacherCourseMutationResponseSchema
>;

export const publicCourseQuerySchema = listSubjectOfferingsQuerySchema.extend({
  q: z.string().trim().max(MAX_COURSE_TITLE_LENGTH).optional(),
});
export type PublicCourseQuery = z.infer<typeof publicCourseQuerySchema>;

const catalogTeacherSchema = z.object({
  id: z.uuid(),
  displayName: z.string().nullable(),
});
export const publicCourseResultsSchema = z.object({
  teachers: z.array(catalogTeacherSchema),
  courses: z.array(
    z.object({
      id: courseIdSchema,
      title: z.string(),
      academicYear: z.string(),
      teacher: catalogTeacherSchema,
      grade: z.string(),
      track: z.string(),
      subject: z.string(),
    }),
  ),
});
export type PublicCourseResults = z.infer<typeof publicCourseResultsSchema>;
