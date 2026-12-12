import {
  adminGradeItemSchema,
  adminGradesResponseSchema,
  adminSubjectItemSchema,
  adminSubjectOfferingItemSchema,
  adminSubjectOfferingsResponseSchema,
  adminSubjectsResponseSchema,
  adminTrackItemSchema,
  adminTracksResponseSchema,
  catalogDeleteResponseSchema,
  gradeTrackDeleteResponseSchema,
  gradeTrackSubjectsResponseSchema,
  type AdminGradeItem,
  type AdminGradesResponse,
  type AdminSubjectItem,
  type AdminSubjectOfferingItem,
  type AdminSubjectOfferingsResponse,
  type AdminSubjectsResponse,
  type AdminTrackItem,
  type AdminTracksResponse,
  type AssociateGradeTrackInput,
  type CatalogDeleteResponse,
  type CreateGradeInput,
  type CreateSubjectInput,
  type CreateSubjectOfferingInput,
  type CreateTrackInput,
  type GradeTrackDeleteResponse,
  type GradeTrackSubjectsResponse,
  type ListSubjectOfferingsQuery,
  type UpdateGradeInput,
  type UpdateSubjectInput,
  type UpdateSubjectOfferingInput,
  type UpdateTrackInput,
} from '@ma3afer/shared';
import type { AuthRequestOptions } from './auth';
import {
  createApiClient,
  getBrowserApiBaseUrl,
  type Ma3aferApiClient,
} from './client';

export type CatalogApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      status: number;
      code?: string;
      message?: string;
      fieldErrors?: Record<string, string>;
    };

const DEFAULT_TIMEOUT_MS = 5000;

function resolveBaseUrl(baseUrl?: string): string {
  return (baseUrl ?? getBrowserApiBaseUrl()).trim().replace(/\/+$/, '');
}

function buildCatalogClient(
  options: AuthRequestOptions = {},
): Ma3aferApiClient {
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

async function executeCatalogRequest<T>(
  call: () => Promise<{
    data?: unknown;
    error?: unknown;
    response: Response;
  }>,
  schema: { parse(input: unknown): T },
): Promise<CatalogApiResult<T>> {
  try {
    const { data, error, response } = await call();
    if (response.ok) {
      return { ok: true, data: schema.parse(data) };
    }

    const parsedError = parseErrorPayload(error);
    return {
      ok: false,
      status: response.status,
      code: parsedError.code,
      message: parsedError.message,
      fieldErrors: parsedError.fieldErrors,
    };
  } catch {
    return {
      ok: false,
      status: 0,
    };
  }
}

export function fetchGradeTrackSubjects(
  gradeId: string,
  trackId: string,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<GradeTrackSubjectsResponse>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.GET('/catalog/grades/{gradeId}/tracks/{trackId}/subjects', {
        params: { path: { gradeId, trackId } },
        ...requestInit(options),
      }),
    gradeTrackSubjectsResponseSchema,
  );
}

export function fetchAdminGrades(
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminGradesResponse>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () => client.GET('/admin/catalog/grades', requestInit(options)),
    adminGradesResponseSchema,
  );
}

export function createAdminGrade(
  payload: CreateGradeInput,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminGradeItem>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.POST('/admin/catalog/grades', {
        body: payload,
        ...requestInit(options),
      }),
    adminGradeItemSchema,
  );
}

export function updateAdminGrade(
  gradeId: string,
  payload: UpdateGradeInput,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminGradeItem>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.PATCH('/admin/catalog/grades/{gradeId}', {
        params: { path: { gradeId } },
        body: payload,
        ...requestInit(options),
      }),
    adminGradeItemSchema,
  );
}

export function deleteAdminGrade(
  gradeId: string,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<CatalogDeleteResponse>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.DELETE('/admin/catalog/grades/{gradeId}', {
        params: { path: { gradeId } },
        ...requestInit(options),
      }),
    catalogDeleteResponseSchema,
  );
}

export function fetchAdminTracks(
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminTracksResponse>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () => client.GET('/admin/catalog/tracks', requestInit(options)),
    adminTracksResponseSchema,
  );
}

export function createAdminTrack(
  payload: CreateTrackInput,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminTrackItem>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.POST('/admin/catalog/tracks', {
        body: payload,
        ...requestInit(options),
      }),
    adminTrackItemSchema,
  );
}

export function updateAdminTrack(
  trackId: string,
  payload: UpdateTrackInput,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminTrackItem>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.PATCH('/admin/catalog/tracks/{trackId}', {
        params: { path: { trackId } },
        body: payload,
        ...requestInit(options),
      }),
    adminTrackItemSchema,
  );
}

export function deleteAdminTrack(
  trackId: string,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<CatalogDeleteResponse>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.DELETE('/admin/catalog/tracks/{trackId}', {
        params: { path: { trackId } },
        ...requestInit(options),
      }),
    catalogDeleteResponseSchema,
  );
}

export function associateAdminGradeTrack(
  gradeId: string,
  payload: AssociateGradeTrackInput,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminGradeItem>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.POST('/admin/catalog/grades/{gradeId}/tracks', {
        params: { path: { gradeId } },
        body: payload,
        ...requestInit(options),
      }),
    adminGradeItemSchema,
  );
}

export function disassociateAdminGradeTrack(
  gradeId: string,
  trackId: string,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<GradeTrackDeleteResponse>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.DELETE('/admin/catalog/grades/{gradeId}/tracks/{trackId}', {
        params: { path: { gradeId, trackId } },
        ...requestInit(options),
      }),
    gradeTrackDeleteResponseSchema,
  );
}

export function fetchAdminSubjects(
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminSubjectsResponse>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () => client.GET('/admin/catalog/subjects', requestInit(options)),
    adminSubjectsResponseSchema,
  );
}

export function createAdminSubject(
  payload: CreateSubjectInput,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminSubjectItem>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.POST('/admin/catalog/subjects', {
        body: payload,
        ...requestInit(options),
      }),
    adminSubjectItemSchema,
  );
}

export function updateAdminSubject(
  subjectId: string,
  payload: UpdateSubjectInput,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminSubjectItem>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.PATCH('/admin/catalog/subjects/{subjectId}', {
        params: { path: { subjectId } },
        body: payload,
        ...requestInit(options),
      }),
    adminSubjectItemSchema,
  );
}

export function deleteAdminSubject(
  subjectId: string,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<CatalogDeleteResponse>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.DELETE('/admin/catalog/subjects/{subjectId}', {
        params: { path: { subjectId } },
        ...requestInit(options),
      }),
    catalogDeleteResponseSchema,
  );
}

export function fetchAdminSubjectOfferings(
  query: ListSubjectOfferingsQuery = {},
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminSubjectOfferingsResponse>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.GET('/admin/catalog/subject-offerings', {
        params: { query },
        ...requestInit(options),
      }),
    adminSubjectOfferingsResponseSchema,
  );
}

export function createAdminSubjectOffering(
  payload: CreateSubjectOfferingInput,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminSubjectOfferingItem>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.POST('/admin/catalog/subject-offerings', {
        body: payload,
        ...requestInit(options),
      }),
    adminSubjectOfferingItemSchema,
  );
}

export function updateAdminSubjectOffering(
  offeringId: string,
  payload: UpdateSubjectOfferingInput,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<AdminSubjectOfferingItem>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.PATCH('/admin/catalog/subject-offerings/{offeringId}', {
        params: { path: { offeringId } },
        body: payload,
        ...requestInit(options),
      }),
    adminSubjectOfferingItemSchema,
  );
}

export function deleteAdminSubjectOffering(
  offeringId: string,
  options: AuthRequestOptions = {},
): Promise<CatalogApiResult<CatalogDeleteResponse>> {
  const client = buildCatalogClient(options);
  return executeCatalogRequest(
    () =>
      client.DELETE('/admin/catalog/subject-offerings/{offeringId}', {
        params: { path: { offeringId } },
        ...requestInit(options),
      }),
    catalogDeleteResponseSchema,
  );
}
