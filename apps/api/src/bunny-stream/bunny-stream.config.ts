export interface BunnyStreamConfig {
  readonly libraryId?: string;
  readonly apiKey?: string;
  readonly tokenAuthKey?: string;
  readonly webhookSecret?: string;
  readonly apiBaseUrl: string;
  readonly tusEndpoint: string;
  readonly embedBaseUrl: string;
  readonly uploadTtlSeconds: number;
  readonly playbackTtlSeconds: number;
}

export const BUNNY_STREAM_CONFIG = Symbol('BUNNY_STREAM_CONFIG');

const DEFAULT_API_BASE_URL = 'https://video.bunnycdn.com';
const DEFAULT_TUS_ENDPOINT = 'https://video.bunnycdn.com/tusupload';
const DEFAULT_EMBED_BASE_URL = 'https://iframe.mediadelivery.net/embed';
const DEFAULT_UPLOAD_TTL_SECONDS = 3600;
const DEFAULT_PLAYBACK_TTL_SECONDS = 300;

function normalizeHttpUrl(
  raw: string | undefined,
  fallback: string,
  envName: string,
): string {
  const candidate = raw?.trim() || fallback;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(`${envName} must be a valid HTTP(S) URL: "${candidate}"`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`${envName} must use https:// or http://: "${candidate}"`);
  }
  return parsed.toString().replace(/\/+$/, '');
}

function parseIntegerRange(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
  envName: string,
): number {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return fallback;
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`${envName} must be an integer, received: "${trimmed}"`);
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (parsed < min || parsed > max) {
    throw new Error(
      `${envName} must be between ${min} and ${max}, received: ${parsed}`,
    );
  }
  return parsed;
}

/**
 * Resolves Bunny Stream configuration from environment variables.
 * Missing secrets leave `libraryId`/`apiKey`/`tokenAuthKey`/`webhookSecret` undefined
 * so provider methods fail closed at request time without blocking OpenAPI generation.
 */
export function resolveBunnyStreamConfig(
  env: NodeJS.ProcessEnv = process.env,
): BunnyStreamConfig {
  const libraryId = env.BUNNY_STREAM_LIBRARY_ID?.trim() || undefined;
  const apiKey = env.BUNNY_STREAM_API_KEY?.trim() || undefined;
  const tokenAuthKey = env.BUNNY_STREAM_TOKEN_AUTH_KEY?.trim() || undefined;
  const webhookSecret = env.BUNNY_STREAM_WEBHOOK_SECRET?.trim() || undefined;

  return {
    libraryId,
    apiKey,
    tokenAuthKey,
    webhookSecret,
    apiBaseUrl: normalizeHttpUrl(
      env.BUNNY_STREAM_API_BASE_URL,
      DEFAULT_API_BASE_URL,
      'BUNNY_STREAM_API_BASE_URL',
    ),
    tusEndpoint: normalizeHttpUrl(
      env.BUNNY_STREAM_TUS_ENDPOINT,
      DEFAULT_TUS_ENDPOINT,
      'BUNNY_STREAM_TUS_ENDPOINT',
    ),
    embedBaseUrl: normalizeHttpUrl(
      env.BUNNY_STREAM_EMBED_BASE_URL,
      DEFAULT_EMBED_BASE_URL,
      'BUNNY_STREAM_EMBED_BASE_URL',
    ),
    uploadTtlSeconds: parseIntegerRange(
      env.BUNNY_STREAM_UPLOAD_TTL_SECONDS,
      DEFAULT_UPLOAD_TTL_SECONDS,
      60,
      86_400,
      'BUNNY_STREAM_UPLOAD_TTL_SECONDS',
    ),
    playbackTtlSeconds: parseIntegerRange(
      env.BUNNY_STREAM_PLAYBACK_TTL_SECONDS,
      DEFAULT_PLAYBACK_TTL_SECONDS,
      30,
      3600,
      'BUNNY_STREAM_PLAYBACK_TTL_SECONDS',
    ),
  };
}
