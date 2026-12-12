import type { CurrentUser, LogoutResponse } from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  fetchCurrentSession,
  getGoogleSignInUrl,
  signOutSession,
  type OpenApiCurrentUserDto,
  type OpenApiLogoutResponseDto,
} from './auth';
import { getBrowserApiBaseUrl } from './client';

describe('OpenAPI auth contract alignment', () => {
  it('keeps generated auth DTOs aligned with @ma3afer/shared contracts', () => {
    expectTypeOf<OpenApiCurrentUserDto>().toEqualTypeOf<CurrentUser>();
    expectTypeOf<OpenApiLogoutResponseDto>().toEqualTypeOf<LogoutResponse>();
  });
});

describe('getBrowserApiBaseUrl & getGoogleSignInUrl', () => {
  it('defaults to http://localhost:3000 in browser context and builds Google sign-in URLs', () => {
    expect(getBrowserApiBaseUrl({})).toBe('http://localhost:3000');
    expect(
      getBrowserApiBaseUrl({
        NEXT_PUBLIC_API_BASE_URL: 'https://api.mo3afer.com/',
      }),
    ).toBe('https://api.mo3afer.com');

    expect(
      getGoogleSignInUrl({
        baseUrl: 'https://api.mo3afer.com/',
        returnTo: '/onboarding',
      }),
    ).toBe('https://api.mo3afer.com/auth/google?returnTo=%2Fonboarding');

    expect(
      getGoogleSignInUrl({
        baseUrl: 'https://api.mo3afer.com',
        returnTo: 'https://evil.com',
      }),
    ).toBe('https://api.mo3afer.com/auth/google');
  });
});

describe('fetchCurrentSession', () => {
  it('returns authenticated user when GET /auth/me responds 200 with credentials included', async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      const request = input instanceof Request ? input : null;
      const url = request ? request.url : String(input);
      const credentials = request?.credentials ?? init?.credentials;

      expect(url).toBe('http://localhost:3000/auth/me');
      expect(credentials).toBe('include');

      return new Response(
        JSON.stringify({
          id: '550e8400-e29b-41d4-a716-446655440000',
          email: 'student@example.com',
          displayName: 'أحمد علي',
          avatarUrl: null,
          role: 'STUDENT',
          onboardingCompleted: false,
          teacherApplicationStatus: null,
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      );
    };

    const result = await fetchCurrentSession({
      baseUrl: 'http://localhost:3000',
      fetch: mockFetch,
    });

    expect(result).toEqual({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'student@example.com',
        displayName: 'أحمد علي',
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: false,
        teacherApplicationStatus: null,
      },
    });
  });

  it('transparently refreshes via POST /auth/refresh when GET /auth/me returns 401', async () => {
    const calls: string[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const request = input instanceof Request ? input : null;
      const url = request ? request.url : String(input);
      const method = request?.method ?? init?.method ?? 'GET';
      const credentials = request?.credentials ?? init?.credentials;
      calls.push(`${method} ${url}`);
      expect(credentials).toBe('include');

      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify({ statusCode: 401 }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        });
      }

      return new Response(
        JSON.stringify({
          id: '550e8400-e29b-41d4-a716-446655440000',
          email: 'student@example.com',
          displayName: 'أحمد علي',
          avatarUrl: null,
          role: 'STUDENT',
          onboardingCompleted: true,
          teacherApplicationStatus: null,
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      );
    };

    const result = await fetchCurrentSession({
      baseUrl: 'http://localhost:3000',
      fetch: mockFetch,
    });

    expect(calls).toEqual([
      'GET http://localhost:3000/auth/me',
      'POST http://localhost:3000/auth/refresh',
    ]);
    expect(result).toEqual({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'student@example.com',
        displayName: 'أحمد علي',
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
    });
  });

  it('returns unauthenticated when both /auth/me and /auth/refresh respond 401', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ statusCode: 401 }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });

    const result = await fetchCurrentSession({
      baseUrl: 'http://localhost:3000',
      fetch: mockFetch,
    });

    expect(result).toEqual({ state: 'unauthenticated' });
  });

  it('returns error network_error when fetch throws', async () => {
    const mockFetch: typeof fetch = async () => {
      throw new Error('ECONNREFUSED');
    };

    const result = await fetchCurrentSession({
      baseUrl: 'http://localhost:3000',
      fetch: mockFetch,
    });

    expect(result).toEqual({ state: 'error', reason: 'network_error' });
  });

  it('deduplicates concurrent POST /auth/refresh requests when multiple /auth/me calls hit 401 simultaneously', async () => {
    let refreshCount = 0;
    const mockFetch: typeof fetch = async (input) => {
      const request = input instanceof Request ? input : null;
      const url = request ? request.url : String(input);

      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify({ statusCode: 401 }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        });
      }

      refreshCount += 1;
      await new Promise((resolve) => setTimeout(resolve, 15));
      return new Response(
        JSON.stringify({
          id: '550e8400-e29b-41d4-a716-446655440000',
          email: 'student@example.com',
          displayName: 'أحمد علي',
          avatarUrl: null,
          role: 'STUDENT',
          onboardingCompleted: true,
          teacherApplicationStatus: null,
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      );
    };

    const [first, second] = await Promise.all([
      fetchCurrentSession({
        baseUrl: 'http://localhost:3000',
        fetch: mockFetch,
      }),
      fetchCurrentSession({
        baseUrl: 'http://localhost:3000',
        fetch: mockFetch,
      }),
    ]);

    expect(refreshCount).toBe(1);
    expect(first).toEqual(second);
    expect(first.state).toBe('authenticated');
  });
});

describe('signOutSession', () => {
  it('calls POST /auth/logout with credentials included and validates response', async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      const request = input instanceof Request ? input : null;
      const url = request ? request.url : String(input);
      const method = request?.method ?? init?.method ?? 'GET';
      const credentials = request?.credentials ?? init?.credentials;

      expect(method).toBe('POST');
      expect(url).toBe('http://localhost:3000/auth/logout');
      expect(credentials).toBe('include');

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const result = await signOutSession({
      baseUrl: 'http://localhost:3000',
      fetch: mockFetch,
    });

    expect(result).toEqual({ ok: true });
  });
});
