import {
  adminCourseDetailResponseSchema,
  adminCourseListResponseSchema,
  type AdminCourseDetailResponse,
  type AdminCourseListResponse,
  type AdminUnpublishReasonInput,
  type ListAdminCoursesQuery,
  type RejectCourseInput,
} from '@ma3afer/shared';
import type { AuthRequestOptions } from './auth';
import type { components } from './generated/schema';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
  type StructuredApiResult,
} from './json-request';

export type OpenApiAdminCourseTeacherDto =
  components['schemas']['AdminCourseTeacherDto'];
export type OpenApiAdminCourseActorDto =
  components['schemas']['AdminCourseActorDto'];
export type OpenApiAdminCourseCountsDto =
  components['schemas']['AdminCourseCountsDto'];
export type OpenApiAdminCourseSummaryDto =
  components['schemas']['AdminCourseSummaryDto'];
export type OpenApiAdminCourseDetailDto =
  components['schemas']['AdminCourseDetailDto'];
export type OpenApiAdminCourseListResponseDto =
  components['schemas']['AdminCourseListResponseDto'];
export type OpenApiAdminCourseDetailResponseDto =
  components['schemas']['AdminCourseDetailResponseDto'];
export type OpenApiRejectCourseDto = components['schemas']['RejectCourseDto'];
export type OpenApiAdminUnpublishReasonDto =
  components['schemas']['AdminUnpublishReasonDto'];

export type AdminCourseApiResult<T> = StructuredApiResult<T>;

/**
 * Lists non-draft Courses (`IN_REVIEW | PUBLISHED | REJECTED | UNPUBLISHED`) and live status counts (Admin).
 */
export function fetchAdminCourses(
  query: ListAdminCoursesQuery = {},
  options: AuthRequestOptions = {},
): Promise<AdminCourseApiResult<AdminCourseListResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.GET('/admin/courses', {
        params: { query },
        ...buildJsonRequestInit(options),
      }),
    adminCourseListResponseSchema,
  );
}

/**
 * Loads full moderation details and ordered outline for a non-draft Course (Admin).
 */
export function fetchAdminCourseDetail(
  courseId: string,
  options: AuthRequestOptions = {},
): Promise<AdminCourseApiResult<AdminCourseDetailResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.GET('/admin/courses/{courseId}', {
        params: { path: { courseId } },
        ...buildJsonRequestInit(options),
      }),
    adminCourseDetailResponseSchema,
  );
}

/**
 * Approves an `IN_REVIEW` Course and transitions it to `PUBLISHED` (Admin).
 */
export function approveAdminCourse(
  courseId: string,
  options: AuthRequestOptions = {},
): Promise<AdminCourseApiResult<AdminCourseDetailResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/courses/{courseId}/approve', {
        params: { path: { courseId } },
        ...buildJsonRequestInit(options),
      }),
    adminCourseDetailResponseSchema,
  );
}

/**
 * Rejects an `IN_REVIEW` Course with feedback for revision (Admin).
 */
export function rejectAdminCourse(
  courseId: string,
  payload: RejectCourseInput,
  options: AuthRequestOptions = {},
): Promise<AdminCourseApiResult<AdminCourseDetailResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/courses/{courseId}/reject', {
        params: { path: { courseId } },
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    adminCourseDetailResponseSchema,
  );
}

/**
 * Unpublishes any `PUBLISHED` Course as an Admin override (`POST /admin/courses/{courseId}/unpublish`).
 */
export function unpublishAdminCourse(
  courseId: string,
  payload: AdminUnpublishReasonInput = {},
  options: AuthRequestOptions = {},
): Promise<AdminCourseApiResult<AdminCourseDetailResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/courses/{courseId}/unpublish', {
        params: { path: { courseId } },
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    adminCourseDetailResponseSchema,
  );
}

/**
 * Republishes an `UNPUBLISHED` Course as an Admin (`POST /admin/courses/{courseId}/republish`).
 */
export function republishAdminCourse(
  courseId: string,
  options: AuthRequestOptions = {},
): Promise<AdminCourseApiResult<AdminCourseDetailResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/courses/{courseId}/republish', {
        params: { path: { courseId } },
        ...buildJsonRequestInit(options),
      }),
    adminCourseDetailResponseSchema,
  );
}

/**
 * Unpublishes an individual Lecture inside a non-draft Course (Admin).
 */
export function unpublishAdminCourseLecture(
  courseId: string,
  lectureId: string,
  payload: AdminUnpublishReasonInput = {},
  options: AuthRequestOptions = {},
): Promise<AdminCourseApiResult<AdminCourseDetailResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/courses/{courseId}/lectures/{lectureId}/unpublish', {
        params: { path: { courseId, lectureId } },
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    adminCourseDetailResponseSchema,
  );
}

/**
 * Restores publication of an individual Lecture inside a non-draft Course (Admin).
 */
export function republishAdminCourseLecture(
  courseId: string,
  lectureId: string,
  options: AuthRequestOptions = {},
): Promise<AdminCourseApiResult<AdminCourseDetailResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/courses/{courseId}/lectures/{lectureId}/republish', {
        params: { path: { courseId, lectureId } },
        ...buildJsonRequestInit(options),
      }),
    adminCourseDetailResponseSchema,
  );
}
