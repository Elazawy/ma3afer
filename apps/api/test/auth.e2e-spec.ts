import { createHash } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { currentUserSchema, logoutResponseSchema } from '@ma3afer/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { AuthClock } from '../src/auth/clock';
import type {
  GoogleOAuthClient,
  GoogleOAuthProfile,
} from '../src/auth/google-oauth.client';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/create-test-app';
import { resetTestDatabase } from './helpers/test-database';

class FakeClock implements AuthClock {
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

class FakeGoogleOAuthClient implements GoogleOAuthClient {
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

function getSetCookieHeaders(headers: Record<string, unknown>): string[] {
  const raw = headers['set-cookie'];
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string');
  }
  if (typeof raw === 'string') {
    return [raw];
  }
  return [];
}

function extractCookiePair(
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

async function completeGoogleSignInFlow(
  app: INestApplication<App>,
  fakeGoogle: FakeGoogleOAuthClient,
  code: string,
  profile: GoogleOAuthProfile,
  returnTo?: string,
) {
  fakeGoogle.profilesByCode.set(code, profile);

  const startRes = await request(app.getHttpServer())
    .get(
      returnTo
        ? `/auth/google?returnTo=${encodeURIComponent(returnTo)}`
        : '/auth/google',
    )
    .expect(302);

  const location = startRes.headers.location;
  const authUrl = new URL(location);
  const state = authUrl.searchParams.get('state');
  const startCookies = getSetCookieHeaders(startRes.headers);
  const stateCookie = extractCookiePair(startCookies, 'ma3afer_oauth_state');

  const callbackRes = await request(app.getHttpServer())
    .get(
      `/auth/google/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state ?? '')}`,
    )
    .set('Cookie', [`ma3afer_oauth_state=${stateCookie.value}`])
    .set('User-Agent', 'Mozilla/5.0 TestBrowser')
    .expect(302);

  const sessionCookies = getSetCookieHeaders(callbackRes.headers);
  const accessCookie = extractCookiePair(sessionCookies, 'ma3afer_access');
  const refreshCookie = extractCookiePair(sessionCookies, 'ma3afer_refresh');

  return {
    startRes,
    callbackRes,
    accessCookie,
    refreshCookie,
  };
}

describe('Auth & Cookie Session Lifecycle (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let fakeClock: FakeClock;
  let fakeGoogle: FakeGoogleOAuthClient;

  beforeAll(async () => {
    fakeClock = new FakeClock();
    fakeGoogle = new FakeGoogleOAuthClient();
    app = await createTestApp({
      clock: fakeClock,
      googleOAuthClient: fakeGoogle,
    });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    fakeGoogle.profilesByCode.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /auth/me returns 401 when unauthenticated', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });

  it('starts Google OAuth with PKCE state cookie, rejects invalid state, and handles cancellation/unverified email', async () => {
    const startRes = await request(app.getHttpServer())
      .get('/auth/google')
      .expect(302);

    expect(startRes.headers['cache-control']).toBe('no-store');
    const redirectUrl = new URL(startRes.headers.location);
    expect(redirectUrl.origin).toBe('https://accounts.google.com');
    expect(redirectUrl.searchParams.get('state')).toBeTruthy();
    expect(redirectUrl.searchParams.get('code_challenge')).toBeTruthy();
    expect(redirectUrl.searchParams.get('code_challenge_method')).toBe('S256');

    const startCookies = getSetCookieHeaders(startRes.headers);
    const stateCookie = extractCookiePair(startCookies, 'ma3afer_oauth_state');
    expect(stateCookie.header).toContain('HttpOnly');
    expect(stateCookie.header).toContain('Path=/auth/google');

    // Missing cookie -> 401
    await request(app.getHttpServer())
      .get('/auth/google/callback?code=c1&state=wrong')
      .expect(401);

    // Mismatched state -> 401
    await request(app.getHttpServer())
      .get('/auth/google/callback?code=c1&state=wrong')
      .set('Cookie', [`ma3afer_oauth_state=${stateCookie.value}`])
      .expect(401);

    // User cancelled Google consent -> redirects back to web with ?authError=google_cancelled
    const cancelRes = await request(app.getHttpServer())
      .get('/auth/google/callback?error=access_denied')
      .set('Cookie', [`ma3afer_oauth_state=${stateCookie.value}`])
      .expect(302);
    expect(cancelRes.headers.location).toBe(
      'http://localhost:3001/?authError=google_cancelled',
    );

    // Unverified Google email -> 401
    fakeGoogle.profilesByCode.set('unverified-code', {
      providerId: 'google-sub-unverified',
      email: 'unverified@example.com',
      emailVerified: false,
      displayName: 'غير موثق',
      avatarUrl: null,
    });
    const startRes2 = await request(app.getHttpServer())
      .get('/auth/google')
      .expect(302);
    const state2 = new URL(startRes2.headers.location).searchParams.get(
      'state',
    );
    const cookie2 = extractCookiePair(
      getSetCookieHeaders(startRes2.headers),
      'ma3afer_oauth_state',
    );
    await request(app.getHttpServer())
      .get(
        `/auth/google/callback?code=unverified-code&state=${encodeURIComponent(state2 ?? '')}`,
      )
      .set('Cookie', [`ma3afer_oauth_state=${cookie2.value}`])
      .expect(401);
  });

  it('creates User + AuthIdentity + hashed RefreshSession on first login, sets httpOnly cookies, and reuses User on repeat login', async () => {
    const profile: GoogleOAuthProfile = {
      providerId: 'google-sub-123',
      email: 'Student@Example.com',
      emailVerified: true,
      displayName: 'أحمد محمد',
      avatarUrl: 'https://lh3.googleusercontent.com/a/avatar1',
    };

    const firstLogin = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'code-first',
      profile,
      '/onboarding',
    );

    expect(firstLogin.callbackRes.headers.location).toBe(
      'http://localhost:3001/onboarding',
    );
    expect(firstLogin.accessCookie.header).toContain('HttpOnly');
    expect(firstLogin.accessCookie.header).toContain('SameSite=Lax');
    expect(firstLogin.accessCookie.header).toContain('Path=/');
    expect(firstLogin.refreshCookie.header).toContain('HttpOnly');
    expect(firstLogin.refreshCookie.header).toContain('SameSite=Lax');
    expect(firstLogin.refreshCookie.header).toContain('Path=/auth');

    const users = await prisma.user.findMany();
    const identities = await prisma.authIdentity.findMany();
    const sessions = await prisma.refreshSession.findMany();

    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({
      email: 'student@example.com',
      displayName: 'أحمد محمد',
      role: 'STUDENT',
      onboardingCompletedAt: null,
    });
    expect(identities).toHaveLength(1);
    expect(identities[0]).toMatchObject({
      userId: users[0].id,
      provider: 'GOOGLE',
      providerId: 'google-sub-123',
    });
    expect(sessions).toHaveLength(1);
    expect(sessions[0].tokenHash).not.toBe(firstLogin.refreshCookie.value);
    expect(sessions[0].tokenHash).toBe(
      createHash('sha256').update(firstLogin.refreshCookie.value).digest('hex'),
    );

    // GET /auth/me returns authenticated identity
    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${firstLogin.accessCookie.value}`])
      .expect(200);
    expect(meRes.headers['cache-control']).toBe('no-store');
    expect(currentUserSchema.parse(meRes.body)).toEqual({
      id: users[0].id,
      email: 'student@example.com',
      displayName: 'أحمد محمد',
      avatarUrl: 'https://lh3.googleusercontent.com/a/avatar1',
      role: 'STUDENT',
      onboardingCompleted: false,
    });

    // Repeat login reuses the same User and AuthIdentity
    const secondLogin = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'code-second',
      {
        ...profile,
        avatarUrl: 'https://lh3.googleusercontent.com/a/avatar2',
      },
    );
    expect(secondLogin.callbackRes.headers.location).toBe(
      'http://localhost:3001/',
    );
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.authIdentity.count()).toBe(1);
    expect(await prisma.refreshSession.count()).toBe(2);

    const meRes2 = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${secondLogin.accessCookie.value}`])
      .expect(200);
    expect(currentUserSchema.parse(meRes2.body)).toMatchObject({
      id: users[0].id,
      avatarUrl: 'https://lh3.googleusercontent.com/a/avatar2',
    });
  });

  it('rotates RefreshSession on /auth/refresh and rejects replayed or expired refresh tokens across the entire family', async () => {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'code-rotate',
      {
        providerId: 'google-sub-rotate',
        email: 'rotate@example.com',
        emailVerified: true,
        displayName: 'سارة حسن',
        avatarUrl: null,
      },
    );

    // Advance past 15-minute access token TTL
    fakeClock.advanceMs(16 * 60 * 1000);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(401);

    // Refresh succeeds and rotates token
    const refreshRes = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [`ma3afer_refresh=${login.refreshCookie.value}`])
      .expect(200);
    expect(refreshRes.headers['cache-control']).toBe('no-store');
    const refreshedUser = currentUserSchema.parse(refreshRes.body);
    expect(refreshedUser.email).toBe('rotate@example.com');

    const rotatedCookies = getSetCookieHeaders(refreshRes.headers);
    const nextAccess = extractCookiePair(rotatedCookies, 'ma3afer_access');
    const nextRefresh = extractCookiePair(rotatedCookies, 'ma3afer_refresh');
    expect(nextRefresh.value).not.toBe(login.refreshCookie.value);

    const oldHash = createHash('sha256')
      .update(login.refreshCookie.value)
      .digest('hex');
    const newHash = createHash('sha256')
      .update(nextRefresh.value)
      .digest('hex');

    const oldRow = await prisma.refreshSession.findUniqueOrThrow({
      where: { tokenHash: oldHash },
    });
    const newRow = await prisma.refreshSession.findUniqueOrThrow({
      where: { tokenHash: newHash },
    });
    expect(oldRow.revokedAt).not.toBeNull();
    expect(oldRow.replacedById).toBe(newRow.id);
    expect(newRow.revokedAt).toBeNull();
    expect(newRow.familyId).toBe(oldRow.familyId);

    // New access cookie works
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${nextAccess.value}`])
      .expect(200);

    // Replay superseded refresh token -> 401 + revokes whole family
    const replayRes = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [`ma3afer_refresh=${login.refreshCookie.value}`])
      .expect(401);
    const replayCleared = getSetCookieHeaders(replayRes.headers);
    expect(replayCleared.some((c) => c.startsWith('ma3afer_access=;'))).toBe(
      true,
    );
    expect(replayCleared.some((c) => c.startsWith('ma3afer_refresh=;'))).toBe(
      true,
    );

    // Both successor refresh token and successor access token are now revoked
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [`ma3afer_refresh=${nextRefresh.value}`])
      .expect(401);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${nextAccess.value}`])
      .expect(401);

    // Expired refresh token (> 30 days) is rejected
    const login2 = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'code-expire',
      {
        providerId: 'google-sub-rotate',
        email: 'rotate@example.com',
        emailVerified: true,
        displayName: 'سارة حسن',
        avatarUrl: null,
      },
    );
    fakeClock.advanceMs(31 * 24 * 60 * 60 * 1000);
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [`ma3afer_refresh=${login2.refreshCookie.value}`])
      .expect(401);
  });

  it('POST /auth/logout revokes RefreshSession in Postgres and clears cookies so subsequent requests return 401', async () => {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'code-logout',
      {
        providerId: 'google-sub-logout',
        email: 'logout@example.com',
        emailVerified: true,
        displayName: 'كريم طارق',
        avatarUrl: null,
      },
    );

    const logoutRes = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', [
        `ma3afer_access=${login.accessCookie.value}`,
        `ma3afer_refresh=${login.refreshCookie.value}`,
      ])
      .expect(200);

    expect(logoutResponseSchema.parse(logoutRes.body)).toEqual({ ok: true });
    const clearedCookies = getSetCookieHeaders(logoutRes.headers);
    expect(clearedCookies.some((c) => c.startsWith('ma3afer_access=;'))).toBe(
      true,
    );
    expect(clearedCookies.some((c) => c.startsWith('ma3afer_refresh=;'))).toBe(
      true,
    );

    const refreshHash = createHash('sha256')
      .update(login.refreshCookie.value)
      .digest('hex');
    const session = await prisma.refreshSession.findUniqueOrThrow({
      where: { tokenHash: refreshHash },
    });
    expect(session.revokedAt).not.toBeNull();

    // Previously captured access & refresh cookies both fail with 401
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [`ma3afer_refresh=${login.refreshCookie.value}`])
      .expect(401);
  });

  it('promoteUserToAdmin promotes an existing user to ADMIN idempotently and updates /auth/me', async () => {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'code-admin',
      {
        providerId: 'google-sub-admin',
        email: 'founder@mo3afer.com',
        emailVerified: true,
        displayName: 'مسؤول المنصة',
        avatarUrl: null,
      },
    );

    const promoted = await promoteUserToAdmin(prisma, 'Founder@Mo3afer.com');
    expect(promoted.status).toBe('promoted');
    expect(promoted.user.role).toBe('ADMIN');

    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);
    expect(currentUserSchema.parse(meRes.body).role).toBe('ADMIN');

    const repeat = await promoteUserToAdmin(prisma, 'founder@mo3afer.com');
    expect(repeat.status).toBe('already_admin');

    await expect(
      promoteUserToAdmin(prisma, 'missing@mo3afer.com'),
    ).rejects.toThrow(/No user found/i);
  });

  it('issues cross-subdomain Secure cookies and credentialed CORS headers for mo3afer.com in production config', async () => {
    const prodGoogle = new FakeGoogleOAuthClient();
    const prodApp = await createTestApp({
      googleOAuthClient: prodGoogle,
      authConfig: {
        webBaseUrl: 'https://mo3afer.com',
        apiPublicUrl: 'https://api.mo3afer.com',
        corsAllowedOrigins: ['https://mo3afer.com'],
        cookieDomain: '.mo3afer.com',
        cookieSecure: true,
        cookieSameSite: 'lax',
      },
    });

    try {
      const login = await completeGoogleSignInFlow(
        prodApp,
        prodGoogle,
        'code-prod',
        {
          providerId: 'google-sub-prod',
          email: 'prod@mo3afer.com',
          emailVerified: true,
          displayName: 'طالب تجريبي',
          avatarUrl: null,
        },
      );

      expect(login.callbackRes.headers.location).toBe('https://mo3afer.com/');
      expect(login.accessCookie.header).toContain('Domain=.mo3afer.com');
      expect(login.accessCookie.header).toContain('Secure');
      expect(login.accessCookie.header).toContain('HttpOnly');
      expect(login.accessCookie.header).toContain('SameSite=Lax');

      expect(login.refreshCookie.header).toContain('Domain=.mo3afer.com');
      expect(login.refreshCookie.header).toContain('Secure');
      expect(login.refreshCookie.header).toContain('HttpOnly');
      expect(login.refreshCookie.header).toContain('SameSite=Lax');

      const corsRes = await request(prodApp.getHttpServer())
        .get('/auth/me')
        .set('Origin', 'https://mo3afer.com')
        .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
        .expect(200);

      expect(corsRes.headers['access-control-allow-origin']).toBe(
        'https://mo3afer.com',
      );
      expect(corsRes.headers['access-control-allow-credentials']).toBe('true');

      // Untrusted Origin is rejected with 403 on state-changing cookie endpoints
      await request(prodApp.getHttpServer())
        .post('/auth/refresh')
        .set('Origin', 'https://evil.example')
        .set('Cookie', [`ma3afer_refresh=${login.refreshCookie.value}`])
        .expect(403);

      await request(prodApp.getHttpServer())
        .post('/auth/logout')
        .set('Origin', 'https://evil.example')
        .set('Cookie', [`ma3afer_refresh=${login.refreshCookie.value}`])
        .expect(403);
    } finally {
      await prodApp.close();
    }
  });

  it('rejects a different Google providerId attempting to claim an existing user email with 409 Conflict', async () => {
    await completeGoogleSignInFlow(app, fakeGoogle, 'code-owner', {
      providerId: 'google-sub-owner',
      email: 'owner@mo3afer.com',
      emailVerified: true,
      displayName: 'المستخدم الأصلي',
      avatarUrl: null,
    });

    fakeGoogle.profilesByCode.set('code-impersonator', {
      providerId: 'google-sub-other',
      email: 'owner@mo3afer.com',
      emailVerified: true,
      displayName: 'محاولة ربط',
      avatarUrl: null,
    });

    const startRes = await request(app.getHttpServer())
      .get('/auth/google')
      .expect(302);
    const state = new URL(startRes.headers.location).searchParams.get('state');
    const stateCookie = extractCookiePair(
      getSetCookieHeaders(startRes.headers),
      'ma3afer_oauth_state',
    );

    await request(app.getHttpServer())
      .get(
        `/auth/google/callback?code=code-impersonator&state=${encodeURIComponent(state ?? '')}`,
      )
      .set('Cookie', [`ma3afer_oauth_state=${stateCookie.value}`])
      .expect(409);

    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.authIdentity.count()).toBe(1);
  });
});
