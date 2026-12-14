import {
  normalizeOptionalHttpUrl,
  parseIntegerRange,
} from '../common/env-config.helpers';

export interface BunnyStorageConfig {
  readonly storageZone?: string;
  readonly storageAccessKey?: string;
  readonly storageRegion: string;
  readonly s3Endpoint: string;
  readonly cdnBaseUrl?: string;
  readonly cdnTokenAuthKey?: string;
  readonly uploadTtlSeconds: number;
  readonly accessTtlSeconds: number;
}

export const BUNNY_STORAGE_CONFIG = Symbol('BUNNY_STORAGE_CONFIG');

const DEFAULT_STORAGE_REGION = 'de';
const DEFAULT_UPLOAD_TTL_SECONDS = 900;
const DEFAULT_ACCESS_TTL_SECONDS = 300;
const VALID_REGION_PATTERN = /^[a-z0-9-]+$/i;

function normalizeStorageRegion(raw: string | undefined): string {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return DEFAULT_STORAGE_REGION;
  }
  if (!VALID_REGION_PATTERN.test(trimmed)) {
    throw new Error(
      `BUNNY_ATTACHMENTS_STORAGE_REGION must contain only letters, digits, or hyphens, received: "${raw}"`,
    );
  }
  return trimmed.toLowerCase();
}

/**
 * Resolves Bunny Storage (S3 direct upload) and Bunny CDN (signed Attachment
 * delivery) configuration from environment variables.
 * Missing secrets leave provider fields undefined so OpenAPI generation works
 * without credentials while runtime endpoints fail closed.
 */
export function resolveBunnyStorageConfig(
  env: NodeJS.ProcessEnv = process.env,
): BunnyStorageConfig {
  const storageZone = env.BUNNY_ATTACHMENTS_STORAGE_ZONE?.trim() || undefined;
  const storageAccessKey =
    env.BUNNY_ATTACHMENTS_STORAGE_ACCESS_KEY?.trim() || undefined;
  const storageRegion = normalizeStorageRegion(
    env.BUNNY_ATTACHMENTS_STORAGE_REGION,
  );
  const s3Endpoint =
    normalizeOptionalHttpUrl(
      env.BUNNY_ATTACHMENTS_S3_ENDPOINT,
      'BUNNY_ATTACHMENTS_S3_ENDPOINT',
    ) ?? `https://${storageRegion}-s3.storage.bunnycdn.com`;
  const cdnBaseUrl = normalizeOptionalHttpUrl(
    env.BUNNY_ATTACHMENTS_CDN_BASE_URL,
    'BUNNY_ATTACHMENTS_CDN_BASE_URL',
  );
  if (cdnBaseUrl && (new URL(cdnBaseUrl).search || new URL(cdnBaseUrl).hash)) {
    throw new Error(
      'BUNNY_ATTACHMENTS_CDN_BASE_URL cannot contain a query or fragment',
    );
  }
  const cdnTokenAuthKey =
    env.BUNNY_ATTACHMENTS_CDN_TOKEN_AUTH_KEY?.trim() || undefined;

  return {
    storageZone,
    storageAccessKey,
    storageRegion,
    s3Endpoint,
    cdnBaseUrl,
    cdnTokenAuthKey,
    uploadTtlSeconds: parseIntegerRange(
      env.BUNNY_ATTACHMENTS_UPLOAD_TTL_SECONDS,
      DEFAULT_UPLOAD_TTL_SECONDS,
      60,
      86_400,
      'BUNNY_ATTACHMENTS_UPLOAD_TTL_SECONDS',
    ),
    accessTtlSeconds: parseIntegerRange(
      env.BUNNY_ATTACHMENTS_ACCESS_TTL_SECONDS,
      DEFAULT_ACCESS_TTL_SECONDS,
      30,
      3600,
      'BUNNY_ATTACHMENTS_ACCESS_TTL_SECONDS',
    ),
  };
}
