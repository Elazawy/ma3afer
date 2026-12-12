import {
  adminTeacherApplicationDetailResponseSchema,
  adminTeacherApplicationListResponseSchema,
  type AdminTeacherApplicationDetailResponse,
  type AdminTeacherApplicationListResponse,
  type ApproveTeacherApplicationInput,
  type ListAdminTeacherApplicationsQuery,
  type RejectTeacherApplicationInput,
} from '@ma3afer/shared';
import type { AuthRequestOptions } from './auth';
import type { components } from './generated/schema';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
  resolveBrowserApiBaseUrl,
  type StructuredApiResult,
} from './json-request';

export type OpenApiAdminTeacherApplicationListResponseDto =
  components['schemas']['AdminTeacherApplicationListResponseDto'];
export type OpenApiAdminTeacherApplicationDetailResponseDto =
  components['schemas']['AdminTeacherApplicationDetailResponseDto'];
export type OpenApiApproveTeacherApplicationDto =
  components['schemas']['ApproveTeacherApplicationDto'];
export type OpenApiRejectTeacherApplicationDto =
  components['schemas']['RejectTeacherApplicationDto'];
export type OpenApiTeachingPermissionItemDto =
  components['schemas']['TeachingPermissionItemDto'];

export type AdminTeacherApplicationApiResult<T> = StructuredApiResult<T>;

/**
 * Lists non-draft Teacher Applications (`SUBMITTED | APPROVED | REJECTED`) and counts (Admin).
 */
export function fetchAdminTeacherApplications(
  query: ListAdminTeacherApplicationsQuery = {},
  options: AuthRequestOptions = {},
): Promise<
  AdminTeacherApplicationApiResult<AdminTeacherApplicationListResponse>
> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.GET('/admin/teacher-applications', {
        params: { query },
        ...buildJsonRequestInit(options),
      }),
    adminTeacherApplicationListResponseSchema,
  );
}

/**
 * Loads full review detail for a submitted or reviewed Teacher Application (Admin).
 */
export function fetchAdminTeacherApplicationDetail(
  applicationId: string,
  options: AuthRequestOptions = {},
): Promise<
  AdminTeacherApplicationApiResult<AdminTeacherApplicationDetailResponse>
> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.GET('/admin/teacher-applications/{applicationId}', {
        params: { path: { applicationId } },
        ...buildJsonRequestInit(options),
      }),
    adminTeacherApplicationDetailResponseSchema,
  );
}

/**
 * Records manual phone verification, approves a submitted application, and grants Teaching Permissions (Admin).
 */
export function approveAdminTeacherApplication(
  applicationId: string,
  payload: ApproveTeacherApplicationInput,
  options: AuthRequestOptions = {},
): Promise<
  AdminTeacherApplicationApiResult<AdminTeacherApplicationDetailResponse>
> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/teacher-applications/{applicationId}/approve', {
        params: { path: { applicationId } },
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    adminTeacherApplicationDetailResponseSchema,
  );
}

/**
 * Rejects a submitted Teacher Application with feedback for revision (Admin).
 */
export function rejectAdminTeacherApplication(
  applicationId: string,
  payload: RejectTeacherApplicationInput,
  options: AuthRequestOptions = {},
): Promise<
  AdminTeacherApplicationApiResult<AdminTeacherApplicationDetailResponse>
> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/teacher-applications/{applicationId}/reject', {
        params: { path: { applicationId } },
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    adminTeacherApplicationDetailResponseSchema,
  );
}

/**
 * Returns the Admin-authenticated URL to inspect/download private National ID evidence.
 */
export function getAdminNationalIdDownloadUrl(
  applicationId: string,
  baseUrl?: string,
): string {
  return `${resolveBrowserApiBaseUrl(baseUrl)}/admin/teacher-applications/${applicationId}/national-id`;
}
