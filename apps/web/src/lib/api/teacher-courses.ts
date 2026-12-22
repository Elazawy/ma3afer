import {
  ONBOARDING_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
  courseLectureMutationResponseSchema,
  courseOutlineResponseSchema,
  coursePackageSchema,
  courseSectionMutationResponseSchema,
  type SaveCoursePackageInput,
  type CoursePackage,
  lectureAttachmentUploadResponseSchema,
  lectureItemMutationResponseSchema,
  lectureQuizImageCompleteResponseSchema,
  lectureQuizImageFailResponseSchema,
  lectureQuizImageUploadResponseSchema,
  lectureVideoUploadResponseSchema,
  lectureVideoViewCountSchema,
  teacherAttachmentAccessResponseSchema,
  teacherCourseDetailResponseSchema,
  teacherCourseMutationResponseSchema,
  teacherCourseStudentsSchema,
  teacherStudentReportSchema,
  teacherCoursesResponseSchema,
  teacherLectureQuizDetailResponseSchema,
  teacherLectureQuizMutationResponseSchema,
  teacherVideoPlaybackResponseSchema,
  type CourseLectureMutationResponse,
  type CourseOutlineResponse,
  type CourseSectionMutationResponse,
  type CloneCourseInput,
  type CreateCourseDraftInput,
  type CreateCourseSectionInput,
  type CreateLectureAttachmentItemInput,
  type CreateLectureQuizImageUploadInput,
  type CreateLectureVideoItemInput,
  type CreateSectionLectureInput,
  type LectureAttachmentUploadResponse,
  type LectureItemMutationResponse,
  type LectureQuizImageCompleteResponse,
  type LectureQuizImageFailResponse,
  type LectureQuizImageUploadResponse,
  type LectureVideoUploadResponse,
  type QuizImageUploadAttemptInput,
  type ReorderCourseSectionsInput,
  type ReorderLectureItemsInput,
  type ReorderSectionLecturesInput,
  type AttachmentUploadAttemptInput,
  type ReportLectureVideoUploadFailureInput,
  type RetryLectureAttachmentUploadInput,
  type RetryLectureVideoUploadInput,
  type SaveLectureQuizItemInput,
  type TeacherAttachmentAccessResponse,
  type TeacherCourseDetailResponse,
  type TeacherCourseMutationResponse,
  type TeacherCoursesResponse,
  type TeacherLectureQuizDetailResponse,
  type TeacherLectureQuizMutationResponse,
  type TeacherVideoPlaybackResponse,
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
export type OpenApiLectureVideoDto = components['schemas']['LectureVideoDto'];
export type OpenApiCourseLectureItemDto =
  components['schemas']['CourseLectureItemDto'];
export type OpenApiBunnyDirectUploadAuthorizationDto =
  components['schemas']['BunnyDirectUploadAuthorizationDto'];
export type OpenApiCreateLectureVideoItemDto =
  components['schemas']['CreateLectureVideoItemDto'];
export type OpenApiReportLectureVideoUploadFailureDto =
  components['schemas']['ReportLectureVideoUploadFailureDto'];
export type OpenApiRetryLectureVideoUploadDto =
  components['schemas']['RetryLectureVideoUploadDto'];
export type OpenApiReorderLectureItemsDto =
  components['schemas']['ReorderLectureItemsDto'];
export type OpenApiLectureVideoUploadResponseDto =
  components['schemas']['LectureVideoUploadResponseDto'];
export type OpenApiLectureItemMutationResponseDto =
  components['schemas']['LectureItemMutationResponseDto'];
export type OpenApiTeacherVideoPlaybackResponseDto =
  components['schemas']['TeacherVideoPlaybackResponseDto'];
export type OpenApiLectureAttachmentDto =
  components['schemas']['LectureAttachmentDto'];
export type OpenApiBunnyStorageDirectUploadAuthorizationDto =
  components['schemas']['BunnyStorageDirectUploadAuthorizationDto'];
export type OpenApiCreateLectureAttachmentItemDto =
  components['schemas']['CreateLectureAttachmentItemDto'];
export type OpenApiAttachmentUploadAttemptDto =
  components['schemas']['AttachmentUploadAttemptDto'];
export type OpenApiRetryLectureAttachmentUploadDto =
  components['schemas']['RetryLectureAttachmentUploadDto'];
export type OpenApiLectureAttachmentUploadResponseDto =
  components['schemas']['LectureAttachmentUploadResponseDto'];
export type OpenApiTeacherAttachmentAccessResponseDto =
  components['schemas']['TeacherAttachmentAccessResponseDto'];
export type OpenApiLectureQuizSummaryDto =
  components['schemas']['LectureQuizSummaryDto'];
export type OpenApiSaveQuizOptionDto =
  components['schemas']['SaveQuizOptionDto'];
export type OpenApiSaveQuizQuestionDto =
  components['schemas']['SaveQuizQuestionDto'];
export type OpenApiSaveLectureQuizItemDto =
  components['schemas']['SaveLectureQuizItemDto'];
export type OpenApiQuizOptionDto = components['schemas']['QuizOptionDto'];
export type OpenApiQuizQuestionDto = components['schemas']['QuizQuestionDto'];
export type OpenApiLectureQuizDetailDto =
  components['schemas']['LectureQuizDetailDto'];
export type OpenApiTeacherLectureQuizDetailResponseDto =
  components['schemas']['TeacherLectureQuizDetailResponseDto'];
export type OpenApiTeacherLectureQuizMutationResponseDto =
  components['schemas']['TeacherLectureQuizMutationResponseDto'];
export type OpenApiQuizImageAssetDto =
  components['schemas']['QuizImageAssetDto'];
export type OpenApiQuizImageUploadSummaryDto =
  components['schemas']['QuizImageUploadSummaryDto'];
export type OpenApiCreateLectureQuizImageUploadDto =
  components['schemas']['CreateLectureQuizImageUploadDto'];
export type OpenApiQuizImageUploadAttemptDto =
  components['schemas']['QuizImageUploadAttemptDto'];
export type OpenApiLectureQuizImageUploadResponseDto =
  components['schemas']['LectureQuizImageUploadResponseDto'];
export type OpenApiLectureQuizImageCompleteResponseDto =
  components['schemas']['LectureQuizImageCompleteResponseDto'];
export type OpenApiLectureQuizImageFailResponseDto =
  components['schemas']['LectureQuizImageFailResponseDto'];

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

export interface CourseMinPriceErrorExtra {
  minPricePiasters?: number;
}

export type CourseSectionMutationApiResult =
  StructuredApiResult<CourseSectionMutationResponse>;
export type CourseLectureMutationApiResult = StructuredApiResult<
  CourseLectureMutationResponse,
  CourseMinPriceErrorExtra
>;
export type CourseOutlineMutationApiResult =
  StructuredApiResult<CourseOutlineResponse>;
export type LectureVideoUploadApiResult =
  StructuredApiResult<LectureVideoUploadResponse>;
export type LectureItemMutationApiResult =
  StructuredApiResult<LectureItemMutationResponse>;
export type TeacherVideoPlaybackApiResult =
  StructuredApiResult<TeacherVideoPlaybackResponse>;
export type LectureAttachmentUploadApiResult =
  StructuredApiResult<LectureAttachmentUploadResponse>;
export type TeacherAttachmentAccessApiResult =
  StructuredApiResult<TeacherAttachmentAccessResponse>;
export type TeacherLectureQuizDetailApiResult =
  StructuredApiResult<TeacherLectureQuizDetailResponse>;
export type TeacherLectureQuizMutationApiResult =
  StructuredApiResult<TeacherLectureQuizMutationResponse>;
export type LectureQuizImageUploadApiResult =
  StructuredApiResult<LectureQuizImageUploadResponse>;
export type LectureQuizImageCompleteApiResult =
  StructuredApiResult<LectureQuizImageCompleteResponse>;
export type LectureQuizImageFailApiResult =
  StructuredApiResult<LectureQuizImageFailResponse>;

function parseMinPriceError(raw: unknown): Partial<CourseMinPriceErrorExtra> {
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

export function fetchLectureVideoViewCounts(
  courseId: string,
  lectureId: string,
  options: AuthRequestOptions = {},
) {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.GET(
        '/teacher/courses/{courseId}/lectures/{lectureId}/view-counts',
        {
          params: { path: { courseId, lectureId } },
          ...buildJsonRequestInit(options),
        },
      ),
    lectureVideoViewCountSchema.array(),
  );
}

export function fetchTeacherCourseStudents(
  courseId: string,
  packageId: string | undefined,
  options: AuthRequestOptions = {},
) {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.GET('/teacher/courses/{courseId}/students', {
        params: { path: { courseId }, query: { packageId } },
        ...buildJsonRequestInit(options),
      }),
    teacherCourseStudentsSchema,
  );
}

export function fetchTeacherStudentReport(
  courseId: string,
  profileId: string,
  packageId: string | undefined,
  options: AuthRequestOptions = {},
) {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.GET('/teacher/courses/{courseId}/students/{profileId}/report', {
        params: { path: { courseId, profileId }, query: { packageId } },
        ...buildJsonRequestInit(options),
      }),
    teacherStudentReportSchema,
  );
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

export function cloneTeacherCourse(
  courseId: string,
  payload: CloneCourseInput,
  options: AuthRequestOptions = {},
): Promise<TeacherCourseMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/teacher/courses/{courseId}/clone', {
        params: { path: { courseId } },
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
 * Submits an owned `DRAFT` Course (`POST /teacher/courses/{courseId}/submit`)
 * into Admin review or immediate publication after 3 distinct Admin approvals.
 */
export function submitTeacherCourse(
  courseId: string,
  options: AuthRequestOptions = {},
): Promise<TeacherCourseMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/teacher/courses/{courseId}/submit', {
        params: { path: { courseId } },
        ...buildJsonRequestInit(options),
      }),
    teacherCourseMutationResponseSchema,
  );
}

/**
 * Returns an owned `REJECTED` Course back to `DRAFT` (`POST /teacher/courses/{courseId}/return-to-draft`).
 */
export function returnTeacherCourseToDraft(
  courseId: string,
  options: AuthRequestOptions = {},
): Promise<TeacherCourseMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/teacher/courses/{courseId}/return-to-draft', {
        params: { path: { courseId } },
        ...buildJsonRequestInit(options),
      }),
    teacherCourseMutationResponseSchema,
  );
}

/**
 * Unpublishes an owned `PUBLISHED` Course (`POST /teacher/courses/{courseId}/unpublish`).
 */
export function unpublishTeacherCourse(
  courseId: string,
  options: AuthRequestOptions = {},
): Promise<TeacherCourseMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/teacher/courses/{courseId}/unpublish', {
        params: { path: { courseId } },
        ...buildJsonRequestInit(options),
      }),
    teacherCourseMutationResponseSchema,
  );
}

/**
 * Republishes an owned `UNPUBLISHED` Course (`POST /teacher/courses/{courseId}/republish`).
 */
export function republishTeacherCourse(
  courseId: string,
  options: AuthRequestOptions = {},
): Promise<TeacherCourseMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/teacher/courses/{courseId}/republish', {
        params: { path: { courseId } },
        ...buildJsonRequestInit(options),
      }),
    teacherCourseMutationResponseSchema,
  );
}

export function saveCoursePackage(
  courseId: string,
  packageId: string | undefined,
  body: SaveCoursePackageInput,
  options: AuthRequestOptions = {},
): Promise<StructuredApiResult<CoursePackage, CourseMinPriceErrorExtra>> {
  const client = buildBrowserApiClient(options);
  const init = { body, ...buildJsonRequestInit(options) };
  return executeStructuredJsonRequest(
    () =>
      packageId
        ? client.PUT('/teacher/courses/{courseId}/packages/{packageId}', {
            ...init,
            params: { path: { courseId, packageId } },
          })
        : client.POST('/teacher/courses/{courseId}/packages', {
            ...init,
            params: { path: { courseId } },
          }),
    coursePackageSchema,
    parseMinPriceError,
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
    parseMinPriceError,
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
    parseMinPriceError,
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

/**
 * Creates a Video Lecture Item and requests scoped Bunny Stream direct upload credentials.
 */
export function createLectureVideoItem(
  courseId: string,
  sectionId: string,
  lectureId: string,
  payload: CreateLectureVideoItemInput,
  options: AuthRequestOptions = {},
): Promise<LectureVideoUploadApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/videos',
        {
          params: { path: { courseId, sectionId, lectureId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    lectureVideoUploadResponseSchema,
  );
}

/**
 * Marks an `UPLOADING` Video Lecture Item as `PROCESSING` after direct Bunny upload succeeds.
 */
export function completeLectureVideoUpload(
  courseId: string,
  sectionId: string,
  lectureId: string,
  itemId: string,
  options: AuthRequestOptions = {},
): Promise<LectureItemMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/video/upload-complete',
        {
          params: { path: { courseId, sectionId, lectureId, itemId } },
          ...buildJsonRequestInit(options),
        },
      ),
    lectureItemMutationResponseSchema,
  );
}

/**
 * Marks an `UPLOADING` Video Lecture Item as `FAILED` after a direct browser upload failure.
 */
export function failLectureVideoUpload(
  courseId: string,
  sectionId: string,
  lectureId: string,
  itemId: string,
  payload: ReportLectureVideoUploadFailureInput = {},
  options: AuthRequestOptions = {},
): Promise<LectureItemMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/video/upload-failed',
        {
          params: { path: { courseId, sectionId, lectureId, itemId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    lectureItemMutationResponseSchema,
  );
}

/**
 * Reissues scoped Bunny Stream upload credentials on an existing failed or interrupted Video Lecture Item.
 */
export function retryLectureVideoUpload(
  courseId: string,
  sectionId: string,
  lectureId: string,
  itemId: string,
  payload: RetryLectureVideoUploadInput = {},
  options: AuthRequestOptions = {},
): Promise<LectureVideoUploadApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/video/retry',
        {
          params: { path: { courseId, sectionId, lectureId, itemId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    lectureVideoUploadResponseSchema,
  );
}

/**
 * Synchronizes a Video Lecture Item's processing and DRM state from Bunny Stream.
 */
export function syncLectureVideoStatus(
  courseId: string,
  sectionId: string,
  lectureId: string,
  itemId: string,
  options: AuthRequestOptions = {},
): Promise<LectureItemMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/video/sync',
        {
          params: { path: { courseId, sectionId, lectureId, itemId } },
          ...buildJsonRequestInit(options),
        },
      ),
    lectureItemMutationResponseSchema,
  );
}

/**
 * Authorizes signed Bunny Stream embed preview playback for a `READY` Video owned by the Teacher.
 */
export function authorizeTeacherVideoPlayback(
  courseId: string,
  sectionId: string,
  lectureId: string,
  itemId: string,
  options: AuthRequestOptions = {},
): Promise<TeacherVideoPlaybackApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/video/playback',
        {
          params: { path: { courseId, sectionId, lectureId, itemId } },
          ...buildJsonRequestInit(options),
        },
      ),
    teacherVideoPlaybackResponseSchema,
  );
}

/**
 * Reorders all Lecture Items within a Lecture (`PUT /teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/reorder`).
 */
export function reorderLectureItems(
  courseId: string,
  sectionId: string,
  lectureId: string,
  payload: ReorderLectureItemsInput,
  options: AuthRequestOptions = {},
): Promise<CourseOutlineMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.PUT(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/reorder',
        {
          params: { path: { courseId, sectionId, lectureId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    courseOutlineResponseSchema,
  );
}

/**
 * Creates a PDF Attachment Lecture Item and requests scoped Bunny Storage direct upload authorization.
 */
export function createLectureAttachmentItem(
  courseId: string,
  sectionId: string,
  lectureId: string,
  payload: CreateLectureAttachmentItemInput,
  options: AuthRequestOptions = {},
): Promise<LectureAttachmentUploadApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/attachments',
        {
          params: { path: { courseId, sectionId, lectureId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    lectureAttachmentUploadResponseSchema,
  );
}

/**
 * Verifies a direct Bunny Storage PDF upload via HEAD and marks the Attachment Item as `READY`.
 */
export function completeLectureAttachmentUpload(
  courseId: string,
  sectionId: string,
  lectureId: string,
  itemId: string,
  payload: AttachmentUploadAttemptInput,
  options: AuthRequestOptions = {},
): Promise<LectureItemMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/attachment/upload-complete',
        {
          params: { path: { courseId, sectionId, lectureId, itemId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    lectureItemMutationResponseSchema,
  );
}

/**
 * Marks an `UPLOADING` PDF Attachment Item as `FAILED` after an unsuccessful direct upload.
 */
export function failLectureAttachmentUpload(
  courseId: string,
  sectionId: string,
  lectureId: string,
  itemId: string,
  payload: AttachmentUploadAttemptInput,
  options: AuthRequestOptions = {},
): Promise<LectureItemMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/attachment/upload-failed',
        {
          params: { path: { courseId, sectionId, lectureId, itemId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    lectureItemMutationResponseSchema,
  );
}

/**
 * Reissues scoped Bunny Storage direct upload authorization on the same PDF Attachment Lecture Item.
 */
export function retryLectureAttachmentUpload(
  courseId: string,
  sectionId: string,
  lectureId: string,
  itemId: string,
  payload: RetryLectureAttachmentUploadInput,
  options: AuthRequestOptions = {},
): Promise<LectureAttachmentUploadApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/attachment/retry',
        {
          params: { path: { courseId, sectionId, lectureId, itemId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    lectureAttachmentUploadResponseSchema,
  );
}

/**
 * Authorizes a short-lived signed Bunny CDN URL to open a `READY` PDF Attachment owned by the Teacher.
 */
export function authorizeTeacherAttachmentAccess(
  courseId: string,
  sectionId: string,
  lectureId: string,
  itemId: string,
  options: AuthRequestOptions = {},
): Promise<TeacherAttachmentAccessApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/attachment/access',
        {
          params: { path: { courseId, sectionId, lectureId, itemId } },
          ...buildJsonRequestInit(options),
        },
      ),
    teacherAttachmentAccessResponseSchema,
  );
}

/**
 * Creates a Quiz Lecture Item with settings, questions, and answer keys inside a Lecture (`POST .../items/quizzes`).
 */
export function createLectureQuizItem(
  courseId: string,
  sectionId: string,
  lectureId: string,
  payload: SaveLectureQuizItemInput,
  options: AuthRequestOptions = {},
): Promise<TeacherLectureQuizMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/quizzes',
        {
          params: { path: { courseId, sectionId, lectureId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    teacherLectureQuizMutationResponseSchema,
  );
}

/**
 * Retrieves an owned Quiz Lecture Item with full settings, ordered questions, options, and answer keys (`GET .../quiz`).
 */
export function getTeacherLectureQuiz(
  courseId: string,
  sectionId: string,
  lectureId: string,
  itemId: string,
  options: AuthRequestOptions = {},
): Promise<TeacherLectureQuizDetailApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.GET(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/quiz',
        {
          params: { path: { courseId, sectionId, lectureId, itemId } },
          ...buildJsonRequestInit(options),
        },
      ),
    teacherLectureQuizDetailResponseSchema,
  );
}

/**
 * Atomically updates a Quiz Lecture Item's title, settings, questions, and answer keys (`PUT .../quiz`).
 */
export function updateLectureQuizItem(
  courseId: string,
  sectionId: string,
  lectureId: string,
  itemId: string,
  payload: SaveLectureQuizItemInput,
  options: AuthRequestOptions = {},
): Promise<TeacherLectureQuizMutationApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.PUT(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/quiz',
        {
          params: { path: { courseId, sectionId, lectureId, itemId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    teacherLectureQuizMutationResponseSchema,
  );
}

/**
 * Reserves a Quiz image slot and issues scoped Bunny Storage direct upload credentials (`POST .../quiz-images`).
 */
export function createLectureQuizImageUpload(
  courseId: string,
  sectionId: string,
  lectureId: string,
  payload: CreateLectureQuizImageUploadInput,
  options: AuthRequestOptions = {},
): Promise<LectureQuizImageUploadApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/quiz-images',
        {
          params: { path: { courseId, sectionId, lectureId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    lectureQuizImageUploadResponseSchema,
  );
}

/**
 * Verifies a direct Bunny Storage Quiz image upload via HEAD and returns a signed CDN asset (`POST .../quiz-images/:imageId/upload-complete`).
 */
export function completeLectureQuizImageUpload(
  courseId: string,
  sectionId: string,
  lectureId: string,
  imageId: string,
  payload: QuizImageUploadAttemptInput,
  options: AuthRequestOptions = {},
): Promise<LectureQuizImageCompleteApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/quiz-images/{imageId}/upload-complete',
        {
          params: { path: { courseId, sectionId, lectureId, imageId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    lectureQuizImageCompleteResponseSchema,
  );
}

/**
 * Marks an UPLOADING Quiz image upload as FAILED after browser direct PUT failure (`POST .../quiz-images/:imageId/upload-failed`).
 */
export function failLectureQuizImageUpload(
  courseId: string,
  sectionId: string,
  lectureId: string,
  imageId: string,
  payload: QuizImageUploadAttemptInput,
  options: AuthRequestOptions = {},
): Promise<LectureQuizImageFailApiResult> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/quiz-images/{imageId}/upload-failed',
        {
          params: { path: { courseId, sectionId, lectureId, imageId } },
          body: payload,
          ...buildJsonRequestInit(options),
        },
      ),
    lectureQuizImageFailResponseSchema,
  );
}
