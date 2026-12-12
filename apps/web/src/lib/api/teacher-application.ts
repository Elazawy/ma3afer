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
import type { components } from './generated/schema';
import {
  DEFAULT_API_TIMEOUT_MS,
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
  parseStructuredErrorPayload,
  resolveBrowserApiBaseUrl,
  type StructuredApiResult,
} from './json-request';

export type OpenApiTeacherApplicationDto =
  components['schemas']['TeacherApplicationDto'];
export type OpenApiTeachingCatalogResponseDto =
  components['schemas']['TeachingCatalogResponseDto'];

export type TeacherApplicationApiResult<T> = StructuredApiResult<
  T,
  { missingFields?: TeacherApplicationRequiredField[] }
>;

function parseMissingFields(raw: unknown): {
  missingFields?: TeacherApplicationRequiredField[];
} {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const missingFields = Array.isArray(obj.missingFields)
    ? obj.missingFields.filter(
        (item): item is TeacherApplicationRequiredField =>
          typeof item === 'string',
      )
    : undefined;
  return { missingFields };
}

/**
 * Loads Grades with offered Subjects backed by active Subject Offerings (`GET /catalog/teaching-options`).
 */
export function fetchTeachingCatalog(
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<TeachingCatalogResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.GET('/catalog/teaching-options', buildJsonRequestInit(options)),
    teachingCatalogResponseSchema,
    parseMissingFields,
  );
}

/**
 * Loads the authenticated Teacher applicant's own Teacher Application (`GET /teacher/application`).
 */
export function fetchMyTeacherApplication(
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<MyTeacherApplicationResponse>> {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () => client.GET('/teacher/application', buildJsonRequestInit(options)),
    myTeacherApplicationResponseSchema,
    parseMissingFields,
  );
}

/**
 * Saves partial or complete `DRAFT` Teacher Application fields (`PUT /teacher/application`).
 */
export async function saveTeacherApplicationDraft(
  payload: SaveTeacherApplicationDraftInput,
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<TeacherApplication>> {
  const client = buildBrowserApiClient(options);
  const result = await executeStructuredJsonRequest(
    () =>
      client.PUT('/teacher/application', {
        body: payload,
        ...buildJsonRequestInit(options),
      }),
    teacherApplicationResponseSchema,
    parseMissingFields,
  );
  return result.ok ? { ok: true, data: result.data.application } : result;
}

/**
 * Submits a complete `DRAFT` Teacher Application (`POST /teacher/application/submit`).
 */
export async function submitTeacherApplication(
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<TeacherApplication>> {
  const client = buildBrowserApiClient(options);
  const result = await executeStructuredJsonRequest(
    () =>
      client.POST('/teacher/application/submit', buildJsonRequestInit(options)),
    teacherApplicationResponseSchema,
    parseMissingFields,
  );
  return result.ok ? { ok: true, data: result.data.application } : result;
}

/**
 * Returns a `REJECTED` Teacher Application back to `DRAFT` for revision (`POST /teacher/application/return-to-draft`).
 */
export async function returnTeacherApplicationToDraft(
  options: AuthRequestOptions = {},
): Promise<TeacherApplicationApiResult<TeacherApplication>> {
  const client = buildBrowserApiClient(options);
  const result = await executeStructuredJsonRequest(
    () =>
      client.POST(
        '/teacher/application/return-to-draft',
        buildJsonRequestInit(options),
      ),
    teacherApplicationResponseSchema,
    parseMissingFields,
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
  const baseUrl = resolveBrowserApiBaseUrl(options.baseUrl);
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
        signal: AbortSignal.timeout(
          options.timeoutMs ?? DEFAULT_API_TIMEOUT_MS,
        ),
      },
    );

    const payload: unknown = await response.json().catch(() => undefined);
    if (response.ok) {
      const parsed = teacherApplicationResponseSchema.parse(payload);
      return { ok: true, data: parsed.application };
    }

    const parsedError = parseStructuredErrorPayload(payload);
    return {
      ok: false,
      status: response.status,
      ...parsedError,
      ...parseMissingFields(payload),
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
  const client = buildBrowserApiClient(options);
  const result = await executeStructuredJsonRequest(
    () =>
      client.DELETE(
        '/teacher/application/national-id',
        buildJsonRequestInit(options),
      ),
    teacherApplicationResponseSchema,
    parseMissingFields,
  );
  return result.ok ? { ok: true, data: result.data.application } : result;
}

/**
 * Returns the owner-authenticated endpoint URL for retrieving the applicant's private National ID document.
 */
export function getMyNationalIdDownloadUrl(baseUrl?: string): string {
  return `${resolveBrowserApiBaseUrl(baseUrl)}/teacher/application/national-id`;
}
