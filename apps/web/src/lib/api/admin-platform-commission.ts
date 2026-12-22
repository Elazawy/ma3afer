import {
  platformCommissionSettingsSchema,
  teacherPlatformCommissionResponseSchema,
  type PlatformCommissionSettings,
  type SetGlobalCommissionInput,
  type SetTeacherCommissionInput,
  type TeacherPlatformCommissionResponse,
} from '@ma3afer/shared';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
  type StructuredApiResult,
} from './json-request';

export function fetchAdminPlatformCommission(
  baseUrl?: string,
): Promise<StructuredApiResult<PlatformCommissionSettings>> {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () => client.GET('/admin/platform-commission', buildJsonRequestInit()),
    platformCommissionSettingsSchema,
  );
}

export function updateGlobalPlatformCommission(
  body: SetGlobalCommissionInput,
  baseUrl?: string,
): Promise<StructuredApiResult<PlatformCommissionSettings>> {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.PUT('/admin/platform-commission', {
        ...buildJsonRequestInit(),
        body,
      }),
    platformCommissionSettingsSchema,
  );
}

export function updateTeacherPlatformCommission(
  teacherId: string,
  body: SetTeacherCommissionInput,
  baseUrl?: string,
): Promise<StructuredApiResult<TeacherPlatformCommissionResponse>> {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.PUT('/admin/platform-commission/teachers/{teacherId}', {
        params: { path: { teacherId } },
        ...buildJsonRequestInit(),
        body,
      }),
    teacherPlatformCommissionResponseSchema,
  );
}
