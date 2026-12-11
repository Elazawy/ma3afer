import {
  currentUserSchema,
  deviceIdentifierSchema,
  isSafeRelativePath,
  logoutResponseSchema,
  type CurrentUser,
  type LogoutResponse,
} from '@ma3afer/shared';
import {
  createApiClient,
  getBrowserApiBaseUrl,
  type ApiClientOptions,
} from './client';
import type { components } from './generated/schema';

export type OpenApiCurrentUserDto =
  components['schemas']['CurrentUserResponseDto'];
export type OpenApiLogoutResponseDto =
  components['schemas']['LogoutResponseDto'];

export type CurrentSessionResult =
  | { state: 'authenticated'; user: CurrentUser }
  | { state: 'unauthenticated' }
  | {
      state: 'error';
      reason: 'network_error' | 'invalid_response' | 'unexpected_status';
    };

export interface AuthRequestOptions extends ApiClientOptions {
  timeoutMs?: number;
}

const DEFAULT_AUTH_TIMEOUT_MS = 5000;
const inFlightRefreshByBaseUrl = new Map<
  string,
  Promise<CurrentSessionResult>
>();

/**
 * Builds the Google OAuth initiation URL on the API server, appending safe `returnTo` and `deviceId` params if provided.
 */
export function getGoogleSignInUrl(options?: {
  baseUrl?: string;
  returnTo?: string;
  deviceId?: string;
}): string {
  const baseUrl = (options?.baseUrl ?? getBrowserApiBaseUrl())
    .trim()
    .replace(/\/+$/, '');
  const url = new URL(`${baseUrl}/auth/google`);
  if (isSafeRelativePath(options?.returnTo)) {
    url.searchParams.set('returnTo', options.returnTo);
  }
  if (options?.deviceId) {
    const parsedDevice = deviceIdentifierSchema.safeParse(options.deviceId);
    if (parsedDevice.success) {
      url.searchParams.set('deviceId', parsedDevice.data);
    }
  }
  return url.toString();
}

function resolveAuthBaseUrl(baseUrl?: string): string {
  return (baseUrl ?? getBrowserApiBaseUrl()).trim().replace(/\/+$/, '');
}

function createAuthApiClient(
  resolvedBaseUrl: string,
  options: AuthRequestOptions,
) {
  return createApiClient({
    baseUrl: resolvedBaseUrl,
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });
}

function parseCurrentUserPayload(data: unknown): CurrentSessionResult {
  const parsed = currentUserSchema.safeParse(data);
  if (!parsed.success) {
    return { state: 'error', reason: 'invalid_response' };
  }
  return { state: 'authenticated', user: parsed.data };
}

async function performSingleFlightRefresh(
  resolvedBaseUrl: string,
  client: ReturnType<typeof createAuthApiClient>,
  timeoutMs: number,
): Promise<CurrentSessionResult> {
  const existing = inFlightRefreshByBaseUrl.get(resolvedBaseUrl);
  if (existing) {
    return existing;
  }

  const refreshPromise = (async (): Promise<CurrentSessionResult> => {
    try {
      const refreshResult = await client.POST('/auth/refresh', {
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (refreshResult.response.status === 200) {
        return parseCurrentUserPayload(refreshResult.data);
      }

      if (refreshResult.response.status === 401) {
        return { state: 'unauthenticated' };
      }

      return { state: 'error', reason: 'unexpected_status' };
    } catch {
      return { state: 'error', reason: 'network_error' };
    }
  })().finally(() => {
    inFlightRefreshByBaseUrl.delete(resolvedBaseUrl);
  });

  inFlightRefreshByBaseUrl.set(resolvedBaseUrl, refreshPromise);
  return refreshPromise;
}

/**
 * Fetches the current authenticated user via `GET /auth/me`, transparently attempting
 * a single-flight `POST /auth/refresh` rotation when `/auth/me` responds with HTTP 401.
 */
export async function fetchCurrentSession(
  options: AuthRequestOptions = {},
): Promise<CurrentSessionResult> {
  const resolvedBaseUrl = resolveAuthBaseUrl(options.baseUrl);
  const client = createAuthApiClient(resolvedBaseUrl, options);
  const timeoutMs = options.timeoutMs ?? DEFAULT_AUTH_TIMEOUT_MS;

  try {
    const meResult = await client.GET('/auth/me', {
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (meResult.response.status === 200) {
      return parseCurrentUserPayload(meResult.data);
    }

    if (meResult.response.status !== 401) {
      return { state: 'error', reason: 'unexpected_status' };
    }

    return await performSingleFlightRefresh(resolvedBaseUrl, client, timeoutMs);
  } catch {
    return { state: 'error', reason: 'network_error' };
  }
}

/**
 * Calls `POST /auth/logout` with credentials included to revoke the server session and clear cookies.
 */
export async function signOutSession(
  options: AuthRequestOptions = {},
): Promise<LogoutResponse> {
  const resolvedBaseUrl = resolveAuthBaseUrl(options.baseUrl);
  const client = createAuthApiClient(resolvedBaseUrl, options);
  const { data, response } = await client.POST('/auth/logout', {
    cache: 'no-store',
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_AUTH_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Logout failed with status ${response.status}`);
  }

  return logoutResponseSchema.parse(data);
}
