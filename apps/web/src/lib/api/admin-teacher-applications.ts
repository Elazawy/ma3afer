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
import {
  createApiClient,
  getBrowserApiBaseUrl,
  type Ma3aferApiClient,
} from './client';
import type { components } from './generated/schema';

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

export type AdminTeacherApplicationApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      status: number;
      code?: string;
      message?: string;
      fieldErrors?: Record<string, string>;
    };

const DEFAULT_TIMEOUT_MS = 10_000;

function resolveBaseUrl(baseUrl?: string): string {
  return (baseUrl ?? getBrowserApiBaseUrl()).trim().replace(/\/+$/, '');
}

function buildClient(options: AuthRequestOptions = {}): Ma3aferApiClient {
  return createApiClient({
    baseUrl: resolveBaseUrl(options.baseUrl),
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });
}

function requestInit(options: AuthRequestOptions = {}): {
  cache: RequestCache;
  signal: AbortSignal;
} {
  return {
    cache: 'no-store',
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  };
}

function parseErrorPayload(raw: unknown): {
  code?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
} {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const code = typeof obj.code === 'string' ? obj.code : undefined;
  const message = typeof obj.message === 'string' ? obj.message : undefined;
  let fieldErrors: Record<string, string> | undefined;
  if (obj.fieldErrors && typeof obj.fieldErrors === 'object') {
    fieldErrors = {};
    for (const [k, v] of Object.entries(
      obj.fieldErrors as Record<string, unknown>,
    )) {
      if (typeof v === 'string') {
        fieldErrors[k] = v;
      }
    }
  }
  return { code, message, fieldErrors };
}

async function executeJsonRequest<T>(
  call: () => Promise<{
    data?: unknown;
    error?: unknown;
    response: Response;
  }>,
  schema: { parse(input: unknown): T },
): Promise<AdminTeacherApplicationApiResult<T>> {
  try {
    const { data, error, response } = await call();
    if (response.ok) {
      return { ok: true, data: schema.parse(data) };
    }
    const parsedError = parseErrorPayload(error);
    return {
      ok: false,
      status: response.status,
      ...parsedError,
    };
  } catch {
    return {
      ok: false,
      status: 0,
    };
  }
}

/**
 * Lists non-draft Teacher Applications (`SUBMITTED | APPROVED | REJECTED`) and counts (Admin).
 */
export function fetchAdminTeacherApplications(
  query: ListAdminTeacherApplicationsQuery = {},
  options: AuthRequestOptions = {},
): Promise<
  AdminTeacherApplicationApiResult<AdminTeacherApplicationListResponse>
> {
  const client = buildClient(options);
  return executeJsonRequest(
    () =>
      client.GET('/admin/teacher-applications', {
        params: { query },
        ...requestInit(options),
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
  const client = buildClient(options);
  return executeJsonRequest(
    () =>
      client.GET('/admin/teacher-applications/{applicationId}', {
        params: { path: { applicationId } },
        ...requestInit(options),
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
  const client = buildClient(options);
  return executeJsonRequest(
    () =>
      client.POST('/admin/teacher-applications/{applicationId}/approve', {
        params: { path: { applicationId } },
        body: payload,
        ...requestInit(options),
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
  const client = buildClient(options);
  return executeJsonRequest(
    () =>
      client.POST('/admin/teacher-applications/{applicationId}/reject', {
        params: { path: { applicationId } },
        body: payload,
        ...requestInit(options),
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
  return `${resolveBaseUrl(baseUrl)}/admin/teacher-applications/${applicationId}/national-id`;
}
