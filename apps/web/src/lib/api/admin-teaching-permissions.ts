import {
  adminApprovedTeacherListResponseSchema,
  adminTeacherPermissionsResponseSchema,
  grantTeachingPermissionResponseSchema,
  revokeTeachingPermissionResponseSchema,
  type AdminApprovedTeacherListResponse,
  type AdminTeacherPermissionsResponse,
  type GrantTeachingPermissionInput,
  type GrantTeachingPermissionResponse,
  type RevokeTeachingPermissionResponse,
} from '@ma3afer/shared';
import type { AuthRequestOptions } from './auth';
import type { components } from './generated/schema';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
  type StructuredApiResult,
} from './json-request';

export type OpenApiAdminApprovedTeacherSummaryDto =
  components['schemas']['AdminApprovedTeacherSummaryDto'];
export type OpenApiAdminApprovedTeacherListResponseDto =
  components['schemas']['AdminApprovedTeacherListResponseDto'];
export type OpenApiAdminTeacherPermissionsResponseDto =
  components['schemas']['AdminTeacherPermissionsResponseDto'];
export type OpenApiGrantTeachingPermissionDto =
  components['schemas']['GrantTeachingPermissionDto'];
export type OpenApiGrantTeachingPermissionResponseDto =
  components['schemas']['GrantTeachingPermissionResponseDto'];
export type OpenApiRevokeTeachingPermissionResponseDto =
  components['schemas']['RevokeTeachingPermissionResponseDto'];

export type AdminTeachingPermissionsApiResult<T> = StructuredApiResult<T>;

/**
 * Lists approved Teachers along with their active Teaching Permission counts (Admin).
 */
export function fetchAdminApprovedTeachers(
  options: AuthRequestOptions = {},
): Promise<
  AdminTeachingPermissionsApiResult<AdminApprovedTeacherListResponse>
> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () => client.GET('/admin/teachers', buildJsonRequestInit(options)),
    adminApprovedTeacherListResponseSchema,
  );
}

/**
 * Loads an approved Teacher's profile summary and active Teaching Permissions (Admin).
 */
export function fetchAdminTeacherPermissions(
  teacherId: string,
  options: AuthRequestOptions = {},
): Promise<AdminTeachingPermissionsApiResult<AdminTeacherPermissionsResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.GET('/admin/teachers/{teacherId}/permissions', {
        params: { path: { teacherId } },
        ...buildJsonRequestInit(options),
      }),
    adminTeacherPermissionsResponseSchema,
  );
}

/**
 * Grants a single Subject-Grade Teaching Permission to an approved Teacher (Admin).
 */
export function grantAdminTeacherPermission(
  teacherId: string,
  payload: GrantTeachingPermissionInput,
  options: AuthRequestOptions = {},
): Promise<AdminTeachingPermissionsApiResult<GrantTeachingPermissionResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/teachers/{teacherId}/permissions', {
        params: { path: { teacherId } },
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    grantTeachingPermissionResponseSchema,
  );
}

/**
 * Revokes a single Teaching Permission from an approved Teacher (Admin).
 */
export function revokeAdminTeacherPermission(
  teacherId: string,
  permissionId: string,
  options: AuthRequestOptions = {},
): Promise<
  AdminTeachingPermissionsApiResult<RevokeTeachingPermissionResponse>
> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.DELETE('/admin/teachers/{teacherId}/permissions/{permissionId}', {
        params: { path: { teacherId, permissionId } },
        ...buildJsonRequestInit(options),
      }),
    revokeTeachingPermissionResponseSchema,
  );
}
