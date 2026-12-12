import { resolve } from 'node:path';

export interface StorageConfig {
  readonly isProduction: boolean;
  readonly bunnyStorageZone?: string;
  readonly bunnyStorageAccessKey?: string;
  readonly bunnyStorageHost: string;
  readonly localEvidenceDir: string;
}

export const STORAGE_CONFIG = Symbol('STORAGE_CONFIG');

const DEFAULT_BUNNY_STORAGE_HOST = 'storage.bunnycdn.com';
const VALID_HOSTNAME_PATTERN = /^[a-z0-9.-]+\.[a-z]{2,}$/i;

function normalizeBunnyStorageHost(raw: string | undefined): string {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return DEFAULT_BUNNY_STORAGE_HOST;
  }
  if (
    trimmed.includes('://') ||
    trimmed.includes('/') ||
    !VALID_HOSTNAME_PATTERN.test(trimmed)
  ) {
    throw new Error(
      `BUNNY_STORAGE_HOST must be a bare hostname without protocol or path, received: "${raw}"`,
    );
  }
  return trimmed.toLowerCase();
}

/**
 * Resolves private evidence storage settings from environment variables.
 * Uses Bunny Storage when zone + access key are provided, otherwise falls back
 * to local disk in non-production environments.
 */
export function resolveStorageConfig(
  env: NodeJS.ProcessEnv = process.env,
): StorageConfig {
  const bunnyStorageZone = env.BUNNY_STORAGE_ZONE?.trim() || undefined;
  const bunnyStorageAccessKey =
    env.BUNNY_STORAGE_ACCESS_KEY?.trim() || undefined;
  const bunnyStorageHost = normalizeBunnyStorageHost(env.BUNNY_STORAGE_HOST);
  const rawLocalDir = env.LOCAL_PRIVATE_EVIDENCE_DIR?.trim();
  const localEvidenceDir = rawLocalDir
    ? resolve(rawLocalDir)
    : resolve(process.cwd(), '.data/private-evidence');

  return {
    isProduction: env.NODE_ENV === 'production',
    bunnyStorageZone,
    bunnyStorageAccessKey,
    bunnyStorageHost,
    localEvidenceDir,
  };
}
