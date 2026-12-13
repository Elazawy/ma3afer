import {
  COURSE_ERROR_CODES,
  ONBOARDING_ERROR_CODES,
  getSuggestedAcademicYears,
  type CourseStatus,
  type PermittedSubjectOfferingItem,
} from '@ma3afer/shared';
import type { AppMessages } from '@/i18n';
import type { TeacherCourseMutationApiResult } from '@/lib/api/teacher-courses';

export interface CourseDraftFormValues {
  subjectOfferingId: string;
  academicYear: string;
  title: string;
  description: string;
}

export type CourseFormFieldKey = keyof CourseDraftFormValues;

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

const COURSE_FORM_FIELDS: readonly CourseFormFieldKey[] = [
  'subjectOfferingId',
  'academicYear',
  'title',
  'description',
];

function isCourseFormFieldKey(value: unknown): value is CourseFormFieldKey {
  return (
    typeof value === 'string' &&
    (COURSE_FORM_FIELDS as readonly string[]).includes(value)
  );
}

function getLocalizedFieldError(
  field: CourseFormFieldKey,
  errorsCopy: AppMessages['teacherCourses']['errors'],
): string {
  switch (field) {
    case 'subjectOfferingId':
      return errorsCopy.offeringRequired;
    case 'academicYear':
      return errorsCopy.invalidAcademicYear;
    case 'title':
      return errorsCopy.invalidTitle;
    case 'description':
      return errorsCopy.invalidDescription;
  }
}

/**
 * Resolves shared Teacher auth/approval/onboarding gate redirects across dashboard and editor views.
 */
export async function resolveTeacherGateRedirect(
  states: readonly string[],
  resolveForbiddenRoute: () => Promise<string | null>,
): Promise<string | null> {
  if (states.includes('unauthenticated')) {
    return '/';
  }
  if (states.includes('onboarding_required')) {
    return '/onboarding';
  }
  if (states.includes('approval_required')) {
    return '/teacher/apply';
  }
  if (states.includes('forbidden')) {
    return resolveForbiddenRoute();
  }
  return null;
}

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
 * Removes a single field's validation error without mutating the source object.
 */
export function clearCourseFieldError(
  prev: CourseFormFieldErrors,
  field: CourseFormFieldKey,
): CourseFormFieldErrors {
  if (!(field in prev)) {
    return prev;
  }
  const next = { ...prev };
  delete next[field];
  return next;
}

/**
 * Validates Course draft form values against a shared Zod schema and resolves localized i18n errors.
 */
export function validateCourseDraftForm<T>(
  schema: {
    safeParse(input: unknown):
      | { success: true; data: T }
      | {
          success: false;
          error: {
            issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey> }>;
          };
        };
  },
  values: CourseDraftFormValues,
  errorsCopy: AppMessages['teacherCourses']['errors'],
  fallbackMessage: string,
):
  | { ok: true; data: T }
  | {
      ok: false;
      fieldErrors: CourseFormFieldErrors;
      formError: string;
    } {
  const parsed = schema.safeParse(values);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }

  const fieldErrors: CourseFormFieldErrors = {};
  let firstError: string | null = null;
  let hasRootIssue = false;

  for (const issue of parsed.error.issues) {
    const key = issue.path[0];
    if (isCourseFormFieldKey(key)) {
      const msg = getLocalizedFieldError(key, errorsCopy);
      if (!(key in fieldErrors)) {
        fieldErrors[key] = msg;
      }
      if (!firstError) {
        firstError = msg;
      }
    } else if (issue.path.length === 0) {
      hasRootIssue = true;
    }
  }

  return {
    ok: false,
    fieldErrors,
    formError:
      firstError ?? (hasRootIssue ? errorsCopy.emptyUpdate : fallbackMessage),
  };
}

/**
 * Maps a failed Course create/update API result exclusively to localized `src/i18n` error text.
 */
export function mapCourseMutationError(
  result: Extract<TeacherCourseMutationApiResult, { ok: false }>,
  errorsCopy: AppMessages['teacherCourses']['errors'],
  fallbackMessage: string,
): { formError: string; fieldErrors: CourseFormFieldErrors } {
  const fieldErrors: CourseFormFieldErrors = {};
  let firstFieldError: string | null = null;

  if (result.fieldErrors) {
    for (const fieldKey of COURSE_FORM_FIELDS) {
      const raw = result.fieldErrors[fieldKey];
      if (typeof raw === 'string' && raw.length > 0) {
        const msg = getLocalizedFieldError(fieldKey, errorsCopy);
        fieldErrors[fieldKey] = msg;
        if (!firstFieldError) {
          firstFieldError = msg;
        }
      }
    }
  }

  let formError = fallbackMessage;
  if (result.code === COURSE_ERROR_CODES.TEACHING_PERMISSION_REQUIRED) {
    formError = errorsCopy.permissionRequired;
  } else if (result.code === COURSE_ERROR_CODES.INVALID_SUBJECT_OFFERING) {
    formError = errorsCopy.invalidOffering;
  } else if (result.code === COURSE_ERROR_CODES.COURSE_NOT_EDITABLE) {
    formError = errorsCopy.notEditable;
  } else if (result.code === COURSE_ERROR_CODES.COURSE_NOT_FOUND) {
    formError = errorsCopy.notFound;
  } else if (result.code === ONBOARDING_ERROR_CODES.VALIDATION_ERROR) {
    formError = firstFieldError ?? fallbackMessage;
  } else if (result.status === 0) {
    formError = errorsCopy.networkError;
  }

  return { formError, fieldErrors };
}
