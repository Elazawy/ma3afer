import {
  ONBOARDING_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
  teacherCourseDetailResponseSchema,
  teacherCourseMutationResponseSchema,
  teacherCoursesResponseSchema,
  type CreateCourseDraftInput,
  type TeacherCourseDetailResponse,
  type TeacherCourseMutationResponse,
  type TeacherCoursesResponse,
  type UpdateCourseDraftInput,
} from '@ma3afer/shared';
import type { AuthRequestOptions } from './auth';
import type { components } from './generated/schema';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
  parseStructuredErrorPayload,
  type StructuredApiResult,
} from './json-request';

export type OpenApiPermittedSubjectOfferingItemDto =
  components['schemas']['PermittedSubjectOfferingItemDto'];
export type OpenApiTeacherCourseDto = components['schemas']['TeacherCourseDto'];
export type OpenApiTeacherCoursesResponseDto =
  components['schemas']['TeacherCoursesResponseDto'];
export type OpenApiTeacherCourseDetailResponseDto =
  components['schemas']['TeacherCourseDetailResponseDto'];
export type OpenApiTeacherCourseMutationResponseDto =
  components['schemas']['TeacherCourseMutationResponseDto'];
export type OpenApiCreateCourseDraftDto =
  components['schemas']['CreateCourseDraftDto'];
export type OpenApiUpdateCourseDraftDto =
  components['schemas']['UpdateCourseDraftDto'];

export type TeacherCoursesFetchResult =
  | { state: 'ok'; data: TeacherCoursesResponse }
  | { state: 'unauthenticated' }
  | { state: 'onboarding_required' }
  | { state: 'approval_required' }
  | { state: 'forbidden' }
  | { state: 'error' };

export type TeacherCourseDetailFetchResult =
  | { state: 'ok'; data: TeacherCourseDetailResponse }
  | { state: 'not_found' }
  | { state: 'unauthenticated' }
  | { state: 'onboarding_required' }
  | { state: 'approval_required' }
  | { state: 'forbidden' }
  | { state: 'error' };

export type TeacherCourseMutationApiResult =
  StructuredApiResult<TeacherCourseMutationResponse>;

function mapTeacherReadError(
  status: number,
  error: unknown,
):
  | { state: 'unauthenticated' }
  | { state: 'onboarding_required' }
  | { state: 'approval_required' }
  | { state: 'forbidden' }
  | { state: 'error' } {
  if (status === 401) {
    return { state: 'unauthenticated' };
  }
  if (status === 403) {
    const { code } = parseStructuredErrorPayload(error);
    if (code === ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED) {
      return { state: 'onboarding_required' };
    }
    if (code === TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED) {
      return { state: 'approval_required' };
    }
    return { state: 'forbidden' };
  }
  return { state: 'error' };
}

/**
 * Loads the approved Teacher's Course drafts and currently permitted Subject Offerings (`GET /teacher/courses`).
 */
export async function fetchTeacherCourses(
  options: AuthRequestOptions = {},
): Promise<TeacherCoursesFetchResult> {
  const client = buildBrowserApiClient(options);

  try {
    const { data, error, response } = await client.GET(
      '/teacher/courses',
      buildJsonRequestInit(options),
    );
    if (response.status === 200) {
      const parsed = teacherCoursesResponseSchema.safeParse(data);
      return parsed.success
        ? { state: 'ok', data: parsed.data }
        : { state: 'error' };
    }
    return mapTeacherReadError(response.status, error);
  } catch {
    return { state: 'error' };
  }
}

/**
 * Loads a single owned Course draft alongside permitted Subject Offerings (`GET /teacher/courses/{courseId}`).
 */
export async function fetchTeacherCourse(
  courseId: string,
  options: AuthRequestOptions = {},
): Promise<TeacherCourseDetailFetchResult> {
  const client = buildBrowserApiClient(options);

  try {
    const { data, error, response } = await client.GET(
      '/teacher/courses/{courseId}',
      {
        params: { path: { courseId } },
        ...buildJsonRequestInit(options),
      },
    );
    if (response.status === 200) {
      const parsed = teacherCourseDetailResponseSchema.safeParse(data);
      return parsed.success
        ? { state: 'ok', data: parsed.data }
        : { state: 'error' };
    }
    if (response.status === 404 || response.status === 400) {
      return { state: 'not_found' };
    }
    return mapTeacherReadError(response.status, error);
  } catch {
    return { state: 'error' };
  }
}

/**
 * Creates a new `DRAFT` Course (`POST /teacher/courses`) for a permitted Subject Offering and Academic Year.
 */
export function createTeacherCourseDraft(
  payload: CreateCourseDraftInput,
  options: AuthRequestOptions = {},
): Promise<TeacherCourseMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/teacher/courses', {
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    teacherCourseMutationResponseSchema,
  );
}

/**
 * Updates an owned `DRAFT` Course (`PATCH /teacher/courses/{courseId}`).
 */
export function updateTeacherCourseDraft(
  courseId: string,
  payload: UpdateCourseDraftInput,
  options: AuthRequestOptions = {},
): Promise<TeacherCourseMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.PATCH('/teacher/courses/{courseId}', {
        params: { path: { courseId } },
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    teacherCourseMutationResponseSchema,
  );
}
