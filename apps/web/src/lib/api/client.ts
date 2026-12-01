import createClient, { type Client } from 'openapi-fetch';
import type { paths } from './generated/schema';

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:3000';

function normalizeBaseUrl(rawUrl: string | undefined): string {
  const trimmed = rawUrl?.trim().replace(/\/+$/, '');
  return trimmed && trimmed.length > 0 ? trimmed : DEFAULT_API_BASE_URL;
}

export function getApiBaseUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  return normalizeBaseUrl(env.API_BASE_URL ?? env.NEXT_PUBLIC_API_BASE_URL);
}

export interface ApiClientOptions {
  baseUrl?: string;
  fetch?: typeof fetch;
}

export type Ma3aferApiClient = Client<paths>;

export function createApiClient(
  options: ApiClientOptions = {},
): Ma3aferApiClient {
  return createClient<paths>({
    baseUrl: normalizeBaseUrl(options.baseUrl ?? getApiBaseUrl()),
    fetch: options.fetch,
  });
}
