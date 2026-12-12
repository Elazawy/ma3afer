import type { AuthRequestOptions } from './auth';
import {
  createApiClient,
  getBrowserApiBaseUrl,
  type Ma3aferApiClient,
} from './client';

export type StructuredApiResult<T, TExtraError extends object = object> =
  | { ok: true; data: T }
  | ({
      ok: false;
      status: number;
      code?: string;
      message?: string;
      fieldErrors?: Record<string, string>;
    } & Partial<TExtraError>);

export const DEFAULT_API_TIMEOUT_MS = 10_000;

export function resolveBrowserApiBaseUrl(baseUrl?: string): string {
  return (baseUrl ?? getBrowserApiBaseUrl()).trim().replace(/\/+$/, '');
}

export function buildBrowserApiClient(
  options: AuthRequestOptions = {},
): Ma3aferApiClient {
  return createApiClient({
    baseUrl: resolveBrowserApiBaseUrl(options.baseUrl),
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });
}

export function buildJsonRequestInit(options: AuthRequestOptions = {}): {
  cache: RequestCache;
  signal: AbortSignal;
} {
  return {
    cache: 'no-store',
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_API_TIMEOUT_MS),
  };
}

export function parseStructuredErrorPayload(raw: unknown): {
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

export async function executeStructuredJsonRequest<
  T,
  TExtraError extends object = object,
>(
  call: () => Promise<{
    data?: unknown;
    error?: unknown;
    response: Response;
  }>,
  schema: { parse(input: unknown): T },
  parseExtraError?: (raw: unknown) => Partial<TExtraError>,
): Promise<StructuredApiResult<T, TExtraError>> {
  try {
    const { data, error, response } = await call();
    if (response.ok) {
      return { ok: true, data: schema.parse(data) };
    }
    const parsedError = parseStructuredErrorPayload(error);
    const extraError = parseExtraError ? parseExtraError(error) : {};
    return {
      ok: false,
      status: response.status,
      ...parsedError,
      ...extraError,
    } as StructuredApiResult<T, TExtraError>;
  } catch {
    return {
      ok: false,
      status: 0,
    };
  }
}
