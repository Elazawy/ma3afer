export type CookieSameSite = 'lax' | 'strict' | 'none';

export interface AuthConfig {
  readonly webBaseUrl: string;
  readonly apiPublicUrl: string;
  readonly corsAllowedOrigins: readonly string[];
  readonly cookieDomain?: string;
  readonly cookieSecure: boolean;
  readonly cookieSameSite: CookieSameSite;
  readonly cookiePrefix: string;
  readonly jwtSecret: string;
  readonly jwtIssuer: string;
  readonly accessTokenTtlSeconds: number;
  readonly refreshTokenTtlDays: number;
  readonly oauthStateTtlSeconds: number;
  readonly deviceChallengeTtlSeconds: number;
  readonly googleClientId?: string;
  readonly googleClientSecret?: string;
}

export interface AuthCookieNames {
  readonly access: string;
  readonly refresh: string;
  readonly oauthState: string;
  readonly device: string;
  readonly deviceChallenge: string;
}

export const AUTH_CONFIG = Symbol('AUTH_CONFIG');

const DEV_ONLY_JWT_SECRET =
  'ma3afer-local-dev-only-jwt-secret-do-not-use-in-production';
const MIN_JWT_SECRET_BYTES = 32;
const DEFAULT_WEB_BASE_URL = 'http://localhost:3001';
const DEFAULT_API_PUBLIC_URL = 'http://localhost:3000';
const DEFAULT_COOKIE_PREFIX = 'ma3afer';
const DEFAULT_JWT_ISSUER = 'ma3afer-api';
const DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 900;
const DEFAULT_REFRESH_TOKEN_TTL_DAYS = 30;
const DEFAULT_OAUTH_STATE_TTL_SECONDS = 600;
const DEFAULT_DEVICE_CHALLENGE_TTL_SECONDS = 600;

function normalizeBaseUrl(raw: string | undefined, fallback: string): string {
  const trimmed = raw?.trim().replace(/\/+$/, '');
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

function parsePositiveInt(
  raw: string | undefined,
  key: string,
  fallback: number,
): number {
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`${key} must be a positive integer, received: "${raw}"`);
  }
  const value = Number.parseInt(trimmed, 10);
  if (value < 1) {
    throw new Error(`${key} must be >= 1, received: ${value}`);
  }
  return value;
}

function parseBoolean(
  raw: string | undefined,
  key: string,
  fallback: boolean,
): boolean {
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'true') {
    return true;
  }
  if (normalized === 'false') {
    return false;
  }
  throw new Error(`${key} must be "true" or "false", received: "${raw}"`);
}

function parseSameSite(raw: string | undefined): CookieSameSite {
  if (raw === undefined || raw.trim() === '') {
    return 'lax';
  }
  const normalized = raw.trim().toLowerCase();
  if (
    normalized === 'lax' ||
    normalized === 'strict' ||
    normalized === 'none'
  ) {
    return normalized;
  }
  throw new Error(
    `AUTH_COOKIE_SAME_SITE must be "lax", "strict", or "none", received: "${raw}"`,
  );
}

function parseCorsOrigins(
  raw: string | undefined,
  webBaseUrl: string,
): readonly string[] {
  if (raw === undefined || raw.trim() === '') {
    return [webBaseUrl];
  }
  const origins = raw
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter((entry) => entry.length > 0);
  return origins.length > 0 ? origins : [webBaseUrl];
}

function resolveJwtSecret(env: NodeJS.ProcessEnv): string {
  const raw = env.AUTH_JWT_SECRET?.trim();
  const isProduction = env.NODE_ENV === 'production';

  if (!raw) {
    if (isProduction) {
      throw new Error(
        'AUTH_JWT_SECRET is required in production and must be at least 32 UTF-8 bytes.',
      );
    }
    return DEV_ONLY_JWT_SECRET;
  }

  if (Buffer.byteLength(raw, 'utf8') < MIN_JWT_SECRET_BYTES) {
    throw new Error(
      `AUTH_JWT_SECRET must be at least ${MIN_JWT_SECRET_BYTES} UTF-8 bytes.`,
    );
  }
  return raw;
}

/**
 * Resolves authentication, cookie, CORS, and Google OAuth configuration from environment variables.
 */
export function resolveAuthConfig(
  env: NodeJS.ProcessEnv = process.env,
): AuthConfig {
  const webBaseUrl = normalizeBaseUrl(env.WEB_BASE_URL, DEFAULT_WEB_BASE_URL);
  const apiPublicUrl = normalizeBaseUrl(
    env.API_PUBLIC_URL,
    DEFAULT_API_PUBLIC_URL,
  );
  const defaultSecure =
    env.NODE_ENV === 'production' ||
    apiPublicUrl.startsWith('https://') ||
    webBaseUrl.startsWith('https://');
  const cookieSecure = parseBoolean(
    env.AUTH_COOKIE_SECURE,
    'AUTH_COOKIE_SECURE',
    defaultSecure,
  );
  const cookieSameSite = parseSameSite(env.AUTH_COOKIE_SAME_SITE);

  if (cookieSameSite === 'none' && !cookieSecure) {
    throw new Error(
      'AUTH_COOKIE_SAME_SITE="none" requires AUTH_COOKIE_SECURE="true".',
    );
  }

  const rawCookieDomain = env.AUTH_COOKIE_DOMAIN?.trim();
  const cookieDomain =
    rawCookieDomain && rawCookieDomain.length > 0 ? rawCookieDomain : undefined;

  const rawCookiePrefix = env.AUTH_COOKIE_PREFIX?.trim();
  const cookiePrefix =
    rawCookiePrefix && rawCookiePrefix.length > 0
      ? rawCookiePrefix
      : DEFAULT_COOKIE_PREFIX;

  const rawIssuer = env.AUTH_JWT_ISSUER?.trim();
  const jwtIssuer =
    rawIssuer && rawIssuer.length > 0 ? rawIssuer : DEFAULT_JWT_ISSUER;

  const googleClientId = env.GOOGLE_CLIENT_ID?.trim() || undefined;
  const googleClientSecret = env.GOOGLE_CLIENT_SECRET?.trim() || undefined;

  return {
    webBaseUrl,
    apiPublicUrl,
    corsAllowedOrigins: parseCorsOrigins(env.CORS_ALLOWED_ORIGINS, webBaseUrl),
    cookieDomain,
    cookieSecure,
    cookieSameSite,
    cookiePrefix,
    jwtSecret: resolveJwtSecret(env),
    jwtIssuer,
    accessTokenTtlSeconds: parsePositiveInt(
      env.AUTH_ACCESS_TOKEN_TTL_SECONDS,
      'AUTH_ACCESS_TOKEN_TTL_SECONDS',
      DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
    ),
    refreshTokenTtlDays: parsePositiveInt(
      env.AUTH_REFRESH_TOKEN_TTL_DAYS,
      'AUTH_REFRESH_TOKEN_TTL_DAYS',
      DEFAULT_REFRESH_TOKEN_TTL_DAYS,
    ),
    oauthStateTtlSeconds: parsePositiveInt(
      env.AUTH_OAUTH_STATE_TTL_SECONDS,
      'AUTH_OAUTH_STATE_TTL_SECONDS',
      DEFAULT_OAUTH_STATE_TTL_SECONDS,
    ),
    deviceChallengeTtlSeconds: parsePositiveInt(
      env.AUTH_DEVICE_CHALLENGE_TTL_SECONDS,
      'AUTH_DEVICE_CHALLENGE_TTL_SECONDS',
      DEFAULT_DEVICE_CHALLENGE_TTL_SECONDS,
    ),
    googleClientId,
    googleClientSecret,
  };
}

/**
 * Computes the cookie names for access, refresh, OAuth state, device, and challenge cookies from config.
 */
export function getCookieNames(config: AuthConfig): AuthCookieNames {
  return {
    access: `${config.cookiePrefix}_access`,
    refresh: `${config.cookiePrefix}_refresh`,
    oauthState: `${config.cookiePrefix}_oauth_state`,
    device: `${config.cookiePrefix}_device`,
    deviceChallenge: `${config.cookiePrefix}_device_challenge`,
  };
}
