import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { AuthClock } from '../../src/auth/clock';
import type {
  GoogleOAuthClient,
  GoogleOAuthProfile,
} from '../../src/auth/google-oauth.client';

export class FakeClock implements AuthClock {
  private currentTime: Date;

  constructor(initial: Date = new Date('2026-12-08T10:00:00.000Z')) {
    this.currentTime = new Date(initial.getTime());
  }

  now(): Date {
    return new Date(this.currentTime.getTime());
  }

  advanceMs(ms: number): void {
    this.currentTime = new Date(this.currentTime.getTime() + ms);
  }
}

export class FakeGoogleOAuthClient implements GoogleOAuthClient {
  public profilesByCode = new Map<string, GoogleOAuthProfile>();
  public lastRedirectUri: string | null = null;
  public lastCodeChallenge: string | null = null;

  buildAuthorizationUrl(params: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }): string {
    this.lastRedirectUri = params.redirectUri;
    this.lastCodeChallenge = params.codeChallenge;
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('state', params.state);
    url.searchParams.set('code_challenge', params.codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    url.searchParams.set('redirect_uri', params.redirectUri);
    return url.toString();
  }

  exchangeCodeForProfile(params: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<GoogleOAuthProfile> {
    const profile = this.profilesByCode.get(params.code);
    if (!profile) {
      return Promise.reject(
        new Error(`Unexpected fake OAuth code: ${params.code}`),
      );
    }
    return Promise.resolve(profile);
  }
}

export function getSetCookieHeaders(
  headers: Record<string, unknown>,
): string[] {
  const raw = headers['set-cookie'];
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string');
  }
  if (typeof raw === 'string') {
    return [raw];
  }
  return [];
}

export function extractCookiePair(
  setCookies: readonly string[],
  name: string,
): { header: string; value: string } {
  const header = setCookies.find((entry) => entry.startsWith(`${name}=`));
  if (!header) {
    throw new Error(`Expected Set-Cookie header for "${name}"`);
  }
  const [nameValue] = header.split(';');
  const eqIndex = nameValue.indexOf('=');
  return {
    header,
    value: nameValue.slice(eqIndex + 1),
  };
}

export interface SignInAttemptOptions {
  returnTo?: string;
  deviceId?: string;
  userAgent?: string;
  acceptHtml?: boolean;
}

export interface HttpTestResponseSnapshot {
  readonly status: number;
  readonly headers: {
    readonly location?: string;
    readonly [key: string]: unknown;
  };
  readonly body: unknown;
}

export interface SignInAttemptResult {
  readonly startRes: HttpTestResponseSnapshot;
  readonly callbackRes: HttpTestResponseSnapshot;
  readonly setCookies: string[];
}

export interface CompletedSignInFlowResult extends SignInAttemptResult {
  readonly accessCookie: { header: string; value: string };
  readonly refreshCookie: { header: string; value: string };
  readonly deviceCookie: { header: string; value: string };
}

export async function startAndCallbackGoogleSignIn(
  app: INestApplication<App>,
  fakeGoogle: FakeGoogleOAuthClient,
  code: string,
  profile: GoogleOAuthProfile,
  options: SignInAttemptOptions = {},
): Promise<SignInAttemptResult> {
  fakeGoogle.profilesByCode.set(code, profile);

  const startUrl = new URL('http://localhost/auth/google');
  if (options.returnTo) {
    startUrl.searchParams.set('returnTo', options.returnTo);
  }
  if (options.deviceId) {
    startUrl.searchParams.set('deviceId', options.deviceId);
  }

  const startRes = await request(app.getHttpServer())
    .get(`${startUrl.pathname}${startUrl.search}`)
    .expect(302);

  const location = startRes.headers.location;
  const authUrl = new URL(location);
  const state = authUrl.searchParams.get('state');
  const startCookies = getSetCookieHeaders(startRes.headers);
  const stateCookie = extractCookiePair(startCookies, 'ma3afer_oauth_state');

  const callbackReq = request(app.getHttpServer())
    .get(
      `/auth/google/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state ?? '')}`,
    )
    .set('Cookie', [`ma3afer_oauth_state=${stateCookie.value}`])
    .set('User-Agent', options.userAgent ?? 'Mozilla/5.0 TestBrowser');

  if (options.acceptHtml) {
    callbackReq.set('Accept', 'text/html');
  }

  const callbackRes = await callbackReq;

  return {
    startRes: {
      status: startRes.status,
      headers: startRes.headers,
      body: startRes.body,
    },
    callbackRes: {
      status: callbackRes.status,
      headers: callbackRes.headers,
      body: callbackRes.body,
    },
    setCookies: getSetCookieHeaders(callbackRes.headers),
  };
}

export async function completeGoogleSignInFlow(
  app: INestApplication<App>,
  fakeGoogle: FakeGoogleOAuthClient,
  code: string,
  profile: GoogleOAuthProfile,
  returnTo?: string,
  options: Omit<SignInAttemptOptions, 'returnTo'> = {},
): Promise<CompletedSignInFlowResult> {
  const attempt = await startAndCallbackGoogleSignIn(
    app,
    fakeGoogle,
    code,
    profile,
    { ...options, returnTo },
  );
  if (attempt.callbackRes.status !== 302) {
    throw new Error(
      `Expected 302 from /auth/google/callback, got ${attempt.callbackRes.status}: ${JSON.stringify(attempt.callbackRes.body)}`,
    );
  }

  const accessCookie = extractCookiePair(attempt.setCookies, 'ma3afer_access');
  const refreshCookie = extractCookiePair(
    attempt.setCookies,
    'ma3afer_refresh',
  );
  const deviceCookie = extractCookiePair(attempt.setCookies, 'ma3afer_device');

  return {
    startRes: attempt.startRes,
    callbackRes: attempt.callbackRes,
    setCookies: attempt.setCookies,
    accessCookie,
    refreshCookie,
    deviceCookie,
  };
}
