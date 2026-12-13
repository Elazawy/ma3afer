import {
  COURSE_ERROR_CODES,
  getSuggestedAcademicYears,
  type CourseStatus,
  type PermittedSubjectOfferingItem,
} from '@ma3afer/shared';
import type { AppMessages } from '@/i18n';
import type { TeacherCourseMutationApiResult } from '@/lib/api/teacher-courses';

export type CourseFormFieldKey =
  'subjectOfferingId' | 'academicYear' | 'title' | 'description';

export type CourseFormFieldErrors = Partial<Record<CourseFormFieldKey, string>>;

export interface GradeOfferingGroup {
  gradeId: string;
  gradeNameAr: string;
  offerings: PermittedSubjectOfferingItem[];
}

export const COURSE_STATUS_BADGE_VARIANT: Record<
  CourseStatus,
  'default' | 'accent' | 'ink' | 'alert'
> = {
  DRAFT: 'default',
  IN_REVIEW: 'ink',
  PUBLISHED: 'accent',
  REJECTED: 'alert',
  UNPUBLISHED: 'default',
};

/**
 * Groups ordered permitted Subject Offerings by Grade for `<optgroup>` dropdown rendering.
 */
export function groupOfferingsByGrade(
  offerings: readonly PermittedSubjectOfferingItem[],
): GradeOfferingGroup[] {
  const groups: GradeOfferingGroup[] = [];
  const byGradeId = new Map<string, GradeOfferingGroup>();

  for (const offering of offerings) {
    let group = byGradeId.get(offering.gradeId);
    if (!group) {
      group = {
        gradeId: offering.gradeId,
        gradeNameAr: offering.grade.nameAr,
        offerings: [],
      };
      byGradeId.set(offering.gradeId, group);
      groups.push(group);
    }
    group.offerings.push(offering);
  }

  return groups;
}

/**
 * Formats a Subject Offering option label in canonical Arabic catalog vocabulary.
 */
export function formatOfferingOptionLabel(
  offering: PermittedSubjectOfferingItem,
  systemLabels: AppMessages['teacherCourses']['systemLabels'],
): string {
  return `${offering.subject.nameAr} — ${offering.track.nameAr} (${systemLabels[offering.track.system]})`;
}

/**
 * Builds the Academic Year select options, preserving an existing course's year even if outside defaults.
 */
export function buildAcademicYearOptions(currentYear?: string): string[] {
  const years = new Set(getSuggestedAcademicYears());
  if (currentYear && currentYear.trim().length > 0) {
    years.add(currentYear.trim());
  }
  return [...years].sort((a, b) => a.localeCompare(b));
}

/**
 * Extracts per-field validation messages from Zod issues keyed by Course form fields.
 */
export function extractCourseZodFieldErrors(
  issues: ReadonlyArray<{
    readonly path: ReadonlyArray<PropertyKey>;
    readonly message: string;
  }>,
): CourseFormFieldErrors {
  const fieldErrors: CourseFormFieldErrors = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (
      key === 'subjectOfferingId' ||
      key === 'academicYear' ||
      key === 'title' ||
      key === 'description'
    ) {
      if (!(key in fieldErrors)) {
        fieldErrors[key] = issue.message;
      }
    }
  }
  return fieldErrors;
}

/**
 * Maps a failed Course create/update API result to localized Arabic error text and field errors.
 */
export function mapCourseMutationError(
  result: Extract<TeacherCourseMutationApiResult, { ok: false }>,
  errorsCopy: AppMessages['teacherCourses']['errors'],
  fallbackMessage: string,
): { formError: string; fieldErrors: CourseFormFieldErrors } {
  let formError = fallbackMessage;

  if (result.code === COURSE_ERROR_CODES.TEACHING_PERMISSION_REQUIRED) {
    formError = errorsCopy.permissionRequired;
  } else if (result.code === COURSE_ERROR_CODES.INVALID_SUBJECT_OFFERING) {
    formError = errorsCopy.invalidOffering;
  } else if (result.code === COURSE_ERROR_CODES.COURSE_NOT_EDITABLE) {
    formError = errorsCopy.notEditable;
  } else if (result.status === 0) {
    formError = errorsCopy.networkError;
  } else if (result.message) {
    formError = result.message;
  }

  const fieldErrors: CourseFormFieldErrors = {};
  if (result.fieldErrors) {
    for (const fieldKey of [
      'subjectOfferingId',
      'academicYear',
      'title',
      'description',
    ] as const) {
      const msg = result.fieldErrors[fieldKey];
      if (typeof msg === 'string' && msg.length > 0) {
        fieldErrors[fieldKey] = msg;
      }
    }
  }

  return { formError, fieldErrors };
}
