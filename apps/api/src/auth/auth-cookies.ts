import type { CookieOptions, Request, Response } from 'express';
import { getCookieNames, type AuthConfig } from './auth.config';

const OAUTH_STATE_COOKIE_PATH = '/auth/google';
const REFRESH_COOKIE_PATH = '/auth';
const ACCESS_COOKIE_PATH = '/';
const DEVICE_COOKIE_PATH = '/auth';
const DEVICE_CHALLENGE_COOKIE_PATH = '/auth/device-limit';
const DEVICE_COOKIE_TTL_MS = 400 * 86_400_000;

function buildSharedDomainOption(
  config: AuthConfig,
): Pick<CookieOptions, 'domain'> | Record<string, never> {
  return config.cookieDomain ? { domain: config.cookieDomain } : {};
}

function buildOAuthStateCookieOptions(config: AuthConfig): CookieOptions {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    path: OAUTH_STATE_COOKIE_PATH,
  };
}

function buildAccessCookieOptions(config: AuthConfig): CookieOptions {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: ACCESS_COOKIE_PATH,
    ...buildSharedDomainOption(config),
  };
}

function buildRefreshCookieOptions(config: AuthConfig): CookieOptions {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: REFRESH_COOKIE_PATH,
    ...buildSharedDomainOption(config),
  };
}

function buildDeviceCookieOptions(config: AuthConfig): CookieOptions {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: DEVICE_COOKIE_PATH,
    ...buildSharedDomainOption(config),
  };
}

function buildDeviceChallengeCookieOptions(config: AuthConfig): CookieOptions {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: DEVICE_CHALLENGE_COOKIE_PATH,
    ...buildSharedDomainOption(config),
  };
}

/**
 * Reads a non-empty string cookie value from the parsed request cookies map.
 */
export function readCookie(req: Request, name: string): string | undefined {
  const cookies = (req.cookies ?? {}) as Record<string, unknown>;
  const value = cookies[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/**
 * Sets the signed OAuth state cookie bound to `/auth/google` on the API host.
 */
export function setOAuthStateCookie(
  res: Response,
  config: AuthConfig,
  value: string,
): void {
  const { oauthState } = getCookieNames(config);
  res.cookie(oauthState, value, {
    ...buildOAuthStateCookieOptions(config),
    maxAge: config.oauthStateTtlSeconds * 1000,
  });
}

/**
 * Clears the OAuth state cookie using the exact matching path and security flags.
 */
export function clearOAuthStateCookie(res: Response, config: AuthConfig): void {
  const { oauthState } = getCookieNames(config);
  res.clearCookie(oauthState, buildOAuthStateCookieOptions(config));
}

/**
 * Sets the httpOnly access and refresh cookies across the configured domain scope.
 */
export function setSessionCookies(
  res: Response,
  config: AuthConfig,
  tokens: { accessToken: string; refreshToken: string },
): void {
  const { access, refresh } = getCookieNames(config);
  res.cookie(access, tokens.accessToken, {
    ...buildAccessCookieOptions(config),
    maxAge: config.accessTokenTtlSeconds * 1000,
  });
  res.cookie(refresh, tokens.refreshToken, {
    ...buildRefreshCookieOptions(config),
    maxAge: config.refreshTokenTtlDays * 86_400_000,
  });
}

/**
 * Clears both access and refresh cookies using exact matching cookie attributes.
 */
export function clearSessionCookies(res: Response, config: AuthConfig): void {
  const { access, refresh } = getCookieNames(config);
  res.clearCookie(access, buildAccessCookieOptions(config));
  res.clearCookie(refresh, buildRefreshCookieOptions(config));
}

/**
 * Persists the browser's Registered Device identifier in an httpOnly cookie scoped to `/auth`.
 */
export function setDeviceCookie(
  res: Response,
  config: AuthConfig,
  deviceIdentifier: string,
): void {
  const { device } = getCookieNames(config);
  res.cookie(device, deviceIdentifier, {
    ...buildDeviceCookieOptions(config),
    maxAge: DEVICE_COOKIE_TTL_MS,
  });
}

/**
 * Sets the short-lived httpOnly device-limit challenge cookie scoped to `/auth/device-limit`.
 */
export function setDeviceChallengeCookie(
  res: Response,
  config: AuthConfig,
  challengeToken: string,
): void {
  const { deviceChallenge } = getCookieNames(config);
  res.cookie(deviceChallenge, challengeToken, {
    ...buildDeviceChallengeCookieOptions(config),
    maxAge: config.deviceChallengeTtlSeconds * 1000,
  });
}

/**
 * Clears the device-limit challenge cookie using exact matching cookie attributes.
 */
export function clearDeviceChallengeCookie(
  res: Response,
  config: AuthConfig,
): void {
  const { deviceChallenge } = getCookieNames(config);
  res.clearCookie(deviceChallenge, buildDeviceChallengeCookieOptions(config));
}
