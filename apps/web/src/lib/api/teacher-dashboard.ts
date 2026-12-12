import {
  ONBOARDING_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
  teacherDashboardResponseSchema,
  type TeacherDashboardResponse,
} from '@ma3afer/shared';
import type { AuthRequestOptions } from './auth';
import { createApiClient, getBrowserApiBaseUrl } from './client';
import type { components } from './generated/schema';

export type OpenApiTeacherDashboardResponseDto =
  components['schemas']['TeacherDashboardResponseDto'];

export type TeacherDashboardFetchResult =
  | { state: 'ok'; data: TeacherDashboardResponse }
  | { state: 'unauthenticated' }
  | { state: 'onboarding_required' }
  | { state: 'approval_required' }
  | { state: 'forbidden' }
  | { state: 'error' };

const DEFAULT_TIMEOUT_MS = 10_000;

function resolveBaseUrl(baseUrl?: string): string {
  return (baseUrl ?? getBrowserApiBaseUrl()).trim().replace(/\/+$/, '');
}

function readErrorCode(raw: unknown): string | undefined {
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const code = (raw as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

/**
 * Loads the approved Teacher Dashboard (`GET /teacher/dashboard`) and distinguishes
 * unauthenticated, onboarding-incomplete, unapproved-teacher, and non-teacher responses.
 */
export async function fetchTeacherDashboard(
  options: AuthRequestOptions = {},
): Promise<TeacherDashboardFetchResult> {
  const client = createApiClient({
    baseUrl: resolveBaseUrl(options.baseUrl),
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });

  try {
    const { data, error, response } = await client.GET('/teacher/dashboard', {
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });

    if (response.status === 200) {
      const parsed = teacherDashboardResponseSchema.safeParse(data);
      return parsed.success
        ? { state: 'ok', data: parsed.data }
        : { state: 'error' };
    }

    if (response.status === 401) {
      return { state: 'unauthenticated' };
    }

    if (response.status === 403) {
      const code = readErrorCode(error);
      if (code === ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED) {
        return { state: 'onboarding_required' };
      }
      if (code === TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED) {
        return { state: 'approval_required' };
      }
      return { state: 'forbidden' };
    }

    return { state: 'error' };
  } catch {
    return { state: 'error' };
  }
}
