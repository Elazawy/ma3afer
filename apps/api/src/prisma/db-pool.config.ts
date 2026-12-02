import type { PoolConfig } from 'pg';

export const HEROKU_ESSENTIAL_0_MAX_CONNECTIONS = 20;
export const DEPLOY_OVERLAP_PROCESSES = 2;
export const RESERVED_DB_CONNECTIONS = 6;
export const DB_POOL_MAX_LIMIT = Math.floor(
  (HEROKU_ESSENTIAL_0_MAX_CONNECTIONS - RESERVED_DB_CONNECTIONS) /
    DEPLOY_OVERLAP_PROCESSES,
);
export const DEFAULT_DB_POOL_MAX = 5;
export const DEFAULT_DB_POOL_IDLE_TIMEOUT_MS = 30_000;
export const DEFAULT_DB_POOL_CONNECTION_TIMEOUT_MS = 5_000;

export const DB_POOL_CONFIG = Symbol('DB_POOL_CONFIG');

function parsePositiveIntEnv(
  env: NodeJS.ProcessEnv,
  key: string,
  defaultValue: number,
  maxValue?: number,
): number {
  const raw = env[key];
  if (raw === undefined || raw.trim() === '') {
    return defaultValue;
  }
  if (!/^\d+$/.test(raw.trim())) {
    throw new Error(`${key} must be a positive integer, received: "${raw}"`);
  }
  const parsed = Number.parseInt(raw.trim(), 10);
  if (parsed < 1) {
    throw new Error(`${key} must be >= 1, received: ${parsed}`);
  }
  if (maxValue !== undefined && parsed > maxValue) {
    throw new Error(
      `${key} (${parsed}) exceeds the per-process safe limit (${maxValue}) for Heroku Postgres Essential-0's ${HEROKU_ESSENTIAL_0_MAX_CONNECTIONS}-connection ceiling across ${DEPLOY_OVERLAP_PROCESSES}-dyno rolling deploys with ${RESERVED_DB_CONNECTIONS} reserved connections (ADR-0005)`,
    );
  }
  return parsed;
}

/**
 * Resolves `pg.Pool` TLS configuration from `DATABASE_SSL` for managed Postgres
 * providers (e.g. `no-verify` for Heroku Postgres Essential-0 self-signed certs).
 */
export function resolveDbSslConfig(
  env: NodeJS.ProcessEnv = process.env,
): PoolConfig['ssl'] | undefined {
  const raw = env.DATABASE_SSL?.trim().toLowerCase();
  if (!raw || raw === 'disable' || raw === 'false') {
    return undefined;
  }
  if (raw === 'no-verify') {
    return { rejectUnauthorized: false };
  }
  if (raw === 'require' || raw === 'verify-full' || raw === 'true') {
    return { rejectUnauthorized: true };
  }
  throw new Error(
    `DATABASE_SSL must be one of "disable", "no-verify", "require", or "verify-full", received: "${env.DATABASE_SSL}"`,
  );
}

/**
 * Resolves bounded `pg.Pool` configuration sized safely within Heroku Postgres
 * Essential-0's 20-connection limit (ADR-0005), capping each process at 7
 * connections (14 across 2 overlapping rolling-deploy dynos) to keep at least
 * 6 connections free for `pg-boss`, release migrations, and operational headroom.
 */
export function resolveDbPoolConfig(
  env: NodeJS.ProcessEnv = process.env,
): PoolConfig {
  const connectionString = env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL is not set. Copy .env.example to .env and fill it in.',
    );
  }

  const ssl = resolveDbSslConfig(env);

  return {
    connectionString,
    max: parsePositiveIntEnv(
      env,
      'DB_POOL_MAX',
      DEFAULT_DB_POOL_MAX,
      DB_POOL_MAX_LIMIT,
    ),
    idleTimeoutMillis: parsePositiveIntEnv(
      env,
      'DB_POOL_IDLE_TIMEOUT_MS',
      DEFAULT_DB_POOL_IDLE_TIMEOUT_MS,
    ),
    connectionTimeoutMillis: parsePositiveIntEnv(
      env,
      'DB_POOL_CONNECTION_TIMEOUT_MS',
      DEFAULT_DB_POOL_CONNECTION_TIMEOUT_MS,
    ),
    allowExitOnIdle: true,
    ...(ssl ? { ssl } : {}),
  };
}
