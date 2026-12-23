import {
  phoneReviewSchema,
  type ResolvePhoneConflict,
  studentDeviceAccountSchema,
  studentDeviceSearchResultSchema,
  type ResetStudentDevices,
} from '@ma3afer/shared';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
} from './json-request';

export function searchStudentDevices(query: string, baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/student-devices/search', {
        ...buildJsonRequestInit(),
        body: { query },
      }),
    studentDeviceSearchResultSchema,
  );
}

export function resetStudentDevices(
  body: ResetStudentDevices,
  baseUrl?: string,
) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/student-devices/reset', {
        ...buildJsonRequestInit(),
        body,
      }),
    studentDeviceAccountSchema,
  );
}

export function resolvePhoneConflict(
  body: ResolvePhoneConflict,
  baseUrl?: string,
) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/phone-conflicts/resolve', {
        ...buildJsonRequestInit(),
        body,
      }),
    phoneReviewSchema,
  );
}
