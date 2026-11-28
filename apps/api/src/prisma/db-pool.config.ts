import type { PoolConfig } from 'pg';

export const HEROKU_ESSENTIAL_0_MAX_CONNECTIONS = 20;
export const DEFAULT_DB_POOL_MAX = 5;
export const MAX_ALLOWED_DB_POOL_MAX = 10;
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
      `${key} (${parsed}) exceeds the safe limit (${maxValue}) for Heroku Postgres Essential-0's ${HEROKU_ESSENTIAL_0_MAX_CONNECTIONS}-connection ceiling (ADR-0005)`,
    );
  }
  return parsed;
}

/**
 * Resolves bounded `pg.Pool` configuration sized safely within Heroku Postgres
 * Essential-0's 20-connection limit (ADR-0005), leaving headroom for rolling deploys,
 * migrations, and `pg-boss`.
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

  return {
    connectionString,
    max: parsePositiveIntEnv(
      env,
      'DB_POOL_MAX',
      DEFAULT_DB_POOL_MAX,
      MAX_ALLOWED_DB_POOL_MAX,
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
  };
}
