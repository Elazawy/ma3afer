import createClient, { type Client } from 'openapi-fetch';
import type { paths } from './generated/schema';

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:3000';
const DEFAULT_BROWSER_API_BASE_URL = 'http://localhost:3000';

function normalizeBaseUrl(
  rawUrl: string | undefined,
  fallback: string,
): string {
  const trimmed = rawUrl?.trim().replace(/\/+$/, '');
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

export function getApiBaseUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  return normalizeBaseUrl(
    env.API_BASE_URL ?? env.NEXT_PUBLIC_API_BASE_URL,
    DEFAULT_API_BASE_URL,
  );
}

/**
 * Resolves the browser-facing API base URL, reading literal `process.env.NEXT_PUBLIC_API_BASE_URL`
 * when `env` is omitted so Next.js client bundling and Cloudflare SSR runtime both resolve it.
 */
export function getBrowserApiBaseUrl(
  env?: Record<string, string | undefined>,
): string {
  const raw =
    env !== undefined
      ? env.NEXT_PUBLIC_API_BASE_URL
      : process.env.NEXT_PUBLIC_API_BASE_URL;
  return normalizeBaseUrl(raw, DEFAULT_BROWSER_API_BASE_URL);
}

export interface ApiClientOptions {
  baseUrl?: string;
  fetch?: typeof fetch;
  credentials?: RequestCredentials;
}

export type Ma3aferApiClient = Client<paths>;

export function createApiClient(
  options: ApiClientOptions = {},
): Ma3aferApiClient {
  return createClient<paths>({
    baseUrl: normalizeBaseUrl(
      options.baseUrl ?? getApiBaseUrl(),
      DEFAULT_API_BASE_URL,
    ),
    fetch: options.fetch,
    credentials: options.credentials,
  });
}
