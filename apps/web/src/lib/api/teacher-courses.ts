import {
  ONBOARDING_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
  courseLectureMutationResponseSchema,
  courseOutlineResponseSchema,
  courseSectionMutationResponseSchema,
  teacherCourseDetailResponseSchema,
  teacherCourseMutationResponseSchema,
  teacherCoursesResponseSchema,
  type CourseLectureMutationResponse,
  type CourseOutlineResponse,
  type CourseSectionMutationResponse,
  type CreateCourseDraftInput,
  type CreateCourseSectionInput,
  type CreateSectionLectureInput,
  type ReorderCourseSectionsInput,
  type ReorderSectionLecturesInput,
  type TeacherCourseDetailResponse,
  type TeacherCourseMutationResponse,
  type TeacherCoursesResponse,
  type UpdateCourseDraftInput,
  type UpdateCourseSectionInput,
  type UpdateSectionLectureInput,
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
export type OpenApiCourseLectureDto = components['schemas']['CourseLectureDto'];
export type OpenApiCourseSectionDto = components['schemas']['CourseSectionDto'];
export type OpenApiCreateCourseSectionDto =
  components['schemas']['CreateCourseSectionDto'];
export type OpenApiUpdateCourseSectionDto =
  components['schemas']['UpdateCourseSectionDto'];
export type OpenApiReorderCourseSectionsDto =
  components['schemas']['ReorderCourseSectionsDto'];
export type OpenApiCreateSectionLectureDto =
  components['schemas']['CreateSectionLectureDto'];
export type OpenApiUpdateSectionLectureDto =
  components['schemas']['UpdateSectionLectureDto'];
export type OpenApiReorderSectionLecturesDto =
  components['schemas']['ReorderSectionLecturesDto'];
export type OpenApiCourseSectionMutationResponseDto =
  components['schemas']['CourseSectionMutationResponseDto'];
export type OpenApiCourseLectureMutationResponseDto =
  components['schemas']['CourseLectureMutationResponseDto'];
export type OpenApiCourseOutlineResponseDto =
  components['schemas']['CourseOutlineResponseDto'];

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

export interface CourseLectureMinPriceErrorExtra {
  minPricePiasters?: number;
}

export type CourseSectionMutationApiResult =
  StructuredApiResult<CourseSectionMutationResponse>;
export type CourseLectureMutationApiResult = StructuredApiResult<
  CourseLectureMutationResponse,
  CourseLectureMinPriceErrorExtra
>;
export type CourseOutlineMutationApiResult =
  StructuredApiResult<CourseOutlineResponse>;

function parseLectureErrorExtra(
  raw: unknown,
): Partial<CourseLectureMinPriceErrorExtra> {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const minPricePiasters = (raw as { minPricePiasters?: unknown })
    .minPricePiasters;
  return typeof minPricePiasters === 'number' &&
    Number.isInteger(minPricePiasters) &&
    minPricePiasters > 0
    ? { minPricePiasters }
    : {};
}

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

/**
 * Adds a new ordered Section to an owned `DRAFT` Course (`POST /teacher/courses/{courseId}/sections`).
 */
export function createCourseSection(
  courseId: string,
  payload: CreateCourseSectionInput,
  options: AuthRequestOptions = {},
): Promise<CourseSectionMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/teacher/courses/{courseId}/sections', {
        params: { path: { courseId } },
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    courseSectionMutationResponseSchema,
  );
}

/**
 * Edits a Section within an owned `DRAFT` Course (`PATCH /teacher/courses/{courseId}/sections/{sectionId}`).
 */
export function updateCourseSection(
  courseId: string,
  sectionId: string,
  payload: UpdateCourseSectionInput,
  options: AuthRequestOptions = {},
): Promise<CourseSectionMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.PATCH('/teacher/courses/{courseId}/sections/{sectionId}', {
        params: { path: { courseId, sectionId } },
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    courseSectionMutationResponseSchema,
  );
}

/**
 * Reorders Sections within an owned `DRAFT` Course (`PUT /teacher/courses/{courseId}/sections/reorder`).
 */
export function reorderCourseSections(
  courseId: string,
  payload: ReorderCourseSectionsInput,
  options: AuthRequestOptions = {},
): Promise<CourseOutlineMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.PUT('/teacher/courses/{courseId}/sections/reorder', {
        params: { path: { courseId } },
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    courseOutlineResponseSchema,
  );
}

/**
 * Adds a Free Preview or paid Lecture to a Section (`POST /teacher/courses/{courseId}/sections/{sectionId}/lectures`).
 */
export function createSectionLecture(
  courseId: string,
  sectionId: string,
  payload: CreateSectionLectureInput,
  options: AuthRequestOptions = {},
): Promise<CourseLectureMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/teacher/courses/{courseId}/sections/{sectionId}/lectures', {
        params: { path: { courseId, sectionId } },
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    courseLectureMutationResponseSchema,
    parseLectureErrorExtra,
  );
}

/**
 * Edits a Lecture title, Free Preview flag, or paid piaster price (`PATCH /teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}`).
 */
export function updateSectionLecture(
  courseId: string,
  sectionId: string,
  lectureId: string,
  payload: UpdateSectionLectureInput,
  options: AuthRequestOptions = {},
): Promise<CourseLectureMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.PATCH(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}',
        {
          params: { path: { courseId, sectionId, lectureId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    courseLectureMutationResponseSchema,
    parseLectureErrorExtra,
  );
}

/**
 * Reorders Lectures within a Section (`PUT /teacher/courses/{courseId}/sections/{sectionId}/lectures/reorder`).
 */
export function reorderSectionLectures(
  courseId: string,
  sectionId: string,
  payload: ReorderSectionLecturesInput,
  options: AuthRequestOptions = {},
): Promise<CourseOutlineMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.PUT(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/reorder',
        {
          params: { path: { courseId, sectionId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    courseOutlineResponseSchema,
  );
}
