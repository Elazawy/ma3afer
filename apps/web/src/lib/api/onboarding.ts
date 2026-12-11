import {
  ONBOARDING_ERROR_CODES,
  academicCatalogResponseSchema,
  studentHomeResponseSchema,
  teacherOnboardingResponseSchema,
  type AcademicCatalogResponse,
  type EgyptianGovernorate,
  type StudentHomeResponse,
  type TeacherOnboardingResponse,
} from '@ma3afer/shared';
import type { AuthRequestOptions } from './auth';
import { createApiClient, getBrowserApiBaseUrl } from './client';
import type { components } from './generated/schema';

export type OpenApiAcademicCatalogResponseDto =
  components['schemas']['AcademicCatalogResponseDto'];
export type OpenApiStudentHomeResponseDto =
  components['schemas']['StudentHomeResponseDto'];
export type OpenApiTeacherOnboardingResponseDto =
  components['schemas']['TeacherOnboardingResponseDto'];

export interface StudentOnboardingPayload {
  fullNameAr: string;
  phone: string;
  parentPhone: string;
  gradeId: string;
  trackId: string;
  governorate: EgyptianGovernorate;
}

export type SubmitStudentOnboardingResult =
  | { ok: true; data: StudentHomeResponse }
  | { ok: false; status: 401 }
  | { ok: false; status: 403 | 409; code?: string; message?: string }
  | {
      ok: false;
      status: 400;
      code?: string;
      message?: string;
      fieldErrors?: Record<string, string>;
    }
  | { ok: false; status: number; message?: string };

export type SelectTeacherPathResult =
  | { ok: true; data: TeacherOnboardingResponse }
  | { ok: false; status: 401 }
  | { ok: false; status: number; code?: string; message?: string };

export type StudentHomeFetchResult =
  | { state: 'ok'; data: StudentHomeResponse }
  | { state: 'unauthenticated' }
  | { state: 'onboarding_required' }
  | { state: 'forbidden' }
  | { state: 'error' };

const DEFAULT_TIMEOUT_MS = 5000;

function resolveBaseUrl(baseUrl?: string): string {
  return (baseUrl ?? getBrowserApiBaseUrl()).trim().replace(/\/+$/, '');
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

/**
 * Loads the seeded Egyptian General Secondary & Baccalaureate Grades and Tracks.
 */
export async function fetchAcademicCatalog(
  options: AuthRequestOptions = {},
): Promise<AcademicCatalogResponse> {
  const client = createApiClient({
    baseUrl: resolveBaseUrl(options.baseUrl),
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });
  const { data, response } = await client.GET('/catalog/grades', {
    cache: 'no-store',
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Catalog fetch failed with status ${response.status}`);
  }
  return academicCatalogResponseSchema.parse(data);
}

/**
 * Submits Student onboarding details (`POST /onboarding/student`).
 */
export async function submitStudentOnboarding(
  payload: StudentOnboardingPayload,
  options: AuthRequestOptions = {},
): Promise<SubmitStudentOnboardingResult> {
  const client = createApiClient({
    baseUrl: resolveBaseUrl(options.baseUrl),
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });

  const { data, error, response } = await client.POST('/onboarding/student', {
    body: payload,
    cache: 'no-store',
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  });

  if (response.status === 201) {
    return {
      ok: true,
      data: studentHomeResponseSchema.parse(data),
    };
  }

  if (response.status === 401) {
    return { ok: false, status: 401 };
  }

  const parsedError = parseErrorPayload(error);

  if (response.status === 400) {
    return {
      ok: false,
      status: 400,
      code: parsedError.code,
      message: parsedError.message,
      fieldErrors: parsedError.fieldErrors,
    };
  }

  if (response.status === 403 || response.status === 409) {
    return {
      ok: false,
      status: response.status,
      code: parsedError.code,
      message: parsedError.message,
    };
  }

  return {
    ok: false,
    status: response.status,
    message: parsedError.message,
  };
}

/**
 * Records Teacher path intent during onboarding (`POST /onboarding/teacher`).
 */
export async function selectTeacherPath(
  options: AuthRequestOptions = {},
): Promise<SelectTeacherPathResult> {
  const client = createApiClient({
    baseUrl: resolveBaseUrl(options.baseUrl),
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });

  const { data, error, response } = await client.POST('/onboarding/teacher', {
    cache: 'no-store',
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  });

  if (response.status === 200) {
    return {
      ok: true,
      data: teacherOnboardingResponseSchema.parse(data),
    };
  }

  if (response.status === 401) {
    return { ok: false, status: 401 };
  }

  const parsedError = parseErrorPayload(error);
  return {
    ok: false,
    status: response.status,
    code: parsedError.code,
    message: parsedError.message,
  };
}

/**
 * Fetches the authenticated Student home payload (`GET /student/home`).
 */
export async function fetchStudentHome(
  options: AuthRequestOptions = {},
): Promise<StudentHomeFetchResult> {
  const client = createApiClient({
    baseUrl: resolveBaseUrl(options.baseUrl),
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });

  try {
    const { data, error, response } = await client.GET('/student/home', {
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });

    if (response.status === 200) {
      const parsed = studentHomeResponseSchema.safeParse(data);
      return parsed.success
        ? { state: 'ok', data: parsed.data }
        : { state: 'error' };
    }

    if (response.status === 401) {
      return { state: 'unauthenticated' };
    }

    if (response.status === 403) {
      const parsedError = parseErrorPayload(error);
      if (parsedError.code === ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED) {
        return { state: 'onboarding_required' };
      }
      return { state: 'forbidden' };
    }

    return { state: 'error' };
  } catch {
    return { state: 'error' };
  }
}
