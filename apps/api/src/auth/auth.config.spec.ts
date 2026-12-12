import { sanitizeReturnTo } from '@ma3afer/shared';
import { getCookieNames, resolveAuthConfig } from './auth.config';

describe('resolveAuthConfig', () => {
  it('resolves safe localhost dev defaults when env is empty', () => {
    const config = resolveAuthConfig({});

    expect(config.webBaseUrl).toBe('http://localhost:3001');
    expect(config.apiPublicUrl).toBe('http://localhost:3000');
    expect(config.cookieDomain).toBeUndefined();
    expect(config.cookieSecure).toBe(false);
    expect(config.cookieSameSite).toBe('lax');
    expect(config.corsAllowedOrigins).toEqual(['http://localhost:3001']);
    expect(config.jwtSecret.length).toBeGreaterThanOrEqual(32);
    expect(config.accessTokenTtlSeconds).toBe(900);
    expect(config.refreshTokenTtlDays).toBe(30);
    expect(config.oauthStateTtlSeconds).toBe(600);
  });

  it('resolves production HTTPS cross-subdomain settings for mo3afer.com and api.mo3afer.com', () => {
    const config = resolveAuthConfig({
      NODE_ENV: 'production',
      AUTH_JWT_SECRET: '0123456789abcdef0123456789abcdef',
      WEB_BASE_URL: 'https://mo3afer.com/',
      API_PUBLIC_URL: 'https://api.mo3afer.com/',
      AUTH_COOKIE_DOMAIN: '.mo3afer.com',
      CORS_ALLOWED_ORIGINS: 'https://mo3afer.com, https://www.mo3afer.com/',
    });

    expect(config.webBaseUrl).toBe('https://mo3afer.com');
    expect(config.apiPublicUrl).toBe('https://api.mo3afer.com');
    expect(config.cookieDomain).toBe('.mo3afer.com');
    expect(config.cookieSecure).toBe(true);
    expect(config.cookieSameSite).toBe('lax');
    expect(config.corsAllowedOrigins).toEqual([
      'https://mo3afer.com',
      'https://www.mo3afer.com',
    ]);
  });

  it('fails fast in production when AUTH_JWT_SECRET is missing or shorter than 32 bytes', () => {
    expect(() => resolveAuthConfig({ NODE_ENV: 'production' })).toThrow(
      /AUTH_JWT_SECRET/,
    );
    expect(() =>
      resolveAuthConfig({
        NODE_ENV: 'production',
        AUTH_JWT_SECRET: 'short-secret',
      }),
    ).toThrow(/32/);
  });

  it('fails fast in any environment when an explicit AUTH_JWT_SECRET is shorter than 32 bytes', () => {
    expect(() =>
      resolveAuthConfig({
        NODE_ENV: 'development',
        AUTH_JWT_SECRET: 'too-short',
      }),
    ).toThrow(/32/);
  });

  it('rejects SameSite=none when cookieSecure is false', () => {
    expect(() =>
      resolveAuthConfig({
        AUTH_COOKIE_SAME_SITE: 'none',
        AUTH_COOKIE_SECURE: 'false',
      }),
    ).toThrow(/AUTH_COOKIE_SAME_SITE/i);
  });
});

describe('getCookieNames', () => {
  it('uses ma3afer prefix by default and supports custom staging prefix', () => {
    expect(getCookieNames(resolveAuthConfig({}))).toEqual({
      access: 'ma3afer_access',
      refresh: 'ma3afer_refresh',
      oauthState: 'ma3afer_oauth_state',
      device: 'ma3afer_device',
      deviceChallenge: 'ma3afer_device_challenge',
    });

    expect(
      getCookieNames(
        resolveAuthConfig({ AUTH_COOKIE_PREFIX: 'ma3afer_staging' }),
      ),
    ).toEqual({
      access: 'ma3afer_staging_access',
      refresh: 'ma3afer_staging_refresh',
      oauthState: 'ma3afer_staging_oauth_state',
      device: 'ma3afer_staging_device',
      deviceChallenge: 'ma3afer_staging_device_challenge',
    });
  });
});

describe('sanitizeReturnTo', () => {
  it('accepts safe relative paths with query strings', () => {
    expect(sanitizeReturnTo('/')).toBe('/');
    expect(sanitizeReturnTo('/courses/1?tab=2')).toBe('/courses/1?tab=2');
  });

  it('rejects protocol-relative URLs, external URLs, backslashes, and control characters', () => {
    expect(sanitizeReturnTo(undefined)).toBe('/');
    expect(sanitizeReturnTo('')).toBe('/');
    expect(sanitizeReturnTo('//evil.com')).toBe('/');
    expect(sanitizeReturnTo('https://evil.com')).toBe('/');
    expect(sanitizeReturnTo('http://evil.com/path')).toBe('/');
    expect(sanitizeReturnTo('/\\evil.com')).toBe('/');
    expect(sanitizeReturnTo('\\\\evil.com')).toBe('/');
    expect(sanitizeReturnTo('/ok\r\nSet-Cookie: a=b')).toBe('/');
    expect(sanitizeReturnTo('relative/path')).toBe('/');
  });
});
