import {
  myTeacherApplicationResponseSchema,
  teacherApplicationResponseSchema,
  teachingCatalogResponseSchema,
  type MyTeacherApplicationResponse,
  type SaveTeacherApplicationDraftInput,
  type TeacherApplication,
  type TeacherApplicationRequiredField,
  type TeachingCatalogResponse,
} from '@ma3afer/shared';
import type { AuthRequestOptions } from './auth';
import {
  createApiClient,
  getBrowserApiBaseUrl,
  type Ma3aferApiClient,
} from './client';
import type { components } from './generated/schema';

export type OpenApiTeacherApplicationDto =
  components['schemas']['TeacherApplicationDto'];
export type OpenApiTeachingCatalogResponseDto =
  components['schemas']['TeachingCatalogResponseDto'];

export type TeacherApplicationApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      status: number;
      code?: string;
      message?: string;
      fieldErrors?: Record<string, string>;
      missingFields?: TeacherApplicationRequiredField[];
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

function parseErrorPayload(raw: unknown): {
  code?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
  missingFields?: TeacherApplicationRequiredField[];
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
  const missingFields = Array.isArray(obj.missingFields)
    ? obj.missingFields.filter(
        (item): item is TeacherApplicationRequiredField =>
          typeof item === 'string',
      )
    : undefined;
  return { code, message, fieldErrors, missingFields };
}

async function executeJsonRequest<T>(
  call: () => Promise<{
    data?: unknown;
    error?: unknown;
    response: Response;
  }>,
  schema: { parse(input: unknown): T },
): Promise<TeacherApplicationApiResult<T>> {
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
 * Loads Grades with offered Subjects backed by active Subject Offerings (`GET /catalog/teaching-options`).
 */
export function fetchTeachingCatalog(
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<TeachingCatalogResponse>> {
  const client = buildClient(options);
  return executeJsonRequest(
    () =>
      client.GET('/catalog/teaching-options', {
        cache: 'no-store',
        signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      }),
    teachingCatalogResponseSchema,
  );
}

/**
 * Loads the authenticated Teacher applicant's own Teacher Application (`GET /teacher/application`).
 */
export function fetchMyTeacherApplication(
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<MyTeacherApplicationResponse>> {
  const client = buildClient(options);
  return executeJsonRequest(
    () =>
      client.GET('/teacher/application', {
        cache: 'no-store',
        signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      }),
    myTeacherApplicationResponseSchema,
  );
}

/**
 * Saves partial or complete `DRAFT` Teacher Application fields (`PUT /teacher/application`).
 */
export async function saveTeacherApplicationDraft(
  payload: SaveTeacherApplicationDraftInput,
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<TeacherApplication>> {
  const client = buildClient(options);
  const result = await executeJsonRequest(
    () =>
      client.PUT('/teacher/application', {
        body: payload,
        cache: 'no-store',
        signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      }),
    teacherApplicationResponseSchema,
  );
  return result.ok ? { ok: true, data: result.data.application } : result;
}

/**
 * Submits a complete `DRAFT` Teacher Application (`POST /teacher/application/submit`).
 */
export async function submitTeacherApplication(
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<TeacherApplication>> {
  const client = buildClient(options);
  const result = await executeJsonRequest(
    () =>
      client.POST('/teacher/application/submit', {
        cache: 'no-store',
        signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      }),
    teacherApplicationResponseSchema,
  );
  return result.ok ? { ok: true, data: result.data.application } : result;
}

/**
 * Returns a `REJECTED` Teacher Application back to `DRAFT` for revision (`POST /teacher/application/return-to-draft`).
 */
export async function returnTeacherApplicationToDraft(
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<TeacherApplication>> {
  const client = buildClient(options);
  const result = await executeJsonRequest(
    () =>
      client.POST('/teacher/application/return-to-draft', {
        cache: 'no-store',
        signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      }),
    teacherApplicationResponseSchema,
  );
  return result.ok ? { ok: true, data: result.data.application } : result;
}

/**
 * Uploads or replaces the private National ID document (`PUT /teacher/application/national-id`).
 */
export async function uploadTeacherApplicationNationalId(
  file: File,
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<TeacherApplication>> {
  const fetchImpl = options.fetch ?? fetch;
  const baseUrl = resolveBaseUrl(options.baseUrl);
  try {
    const response = await fetchImpl(
      `${baseUrl}/teacher/application/national-id`,
      {
        method: 'PUT',
        credentials: options.credentials ?? 'include',
        cache: 'no-store',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          'X-File-Name': encodeURIComponent(file.name),
        },
        body: file,
        signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      },
    );

    const payload: unknown = await response.json().catch(() => undefined);
    if (response.ok) {
      const parsed = teacherApplicationResponseSchema.parse(payload);
      return { ok: true, data: parsed.application };
    }

    const parsedError = parseErrorPayload(payload);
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
 * Removes the private National ID document from a `DRAFT` application (`DELETE /teacher/application/national-id`).
 */
export async function removeTeacherApplicationNationalId(
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<TeacherApplication>> {
  const client = buildClient(options);
  const result = await executeJsonRequest(
    () =>
      client.DELETE('/teacher/application/national-id', {
        cache: 'no-store',
        signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      }),
    teacherApplicationResponseSchema,
  );
  return result.ok ? { ok: true, data: result.data.application } : result;
}

/**
 * Returns the owner-authenticated endpoint URL for retrieving the applicant's private National ID document.
 */
export function getMyNationalIdDownloadUrl(baseUrl?: string): string {
  return `${resolveBaseUrl(baseUrl)}/teacher/application/national-id`;
}
