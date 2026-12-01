import type { HealthResponse } from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { getApiBaseUrl } from './client';
import { fetchSystemHealth, type OpenApiHealthDto } from './health';

describe('OpenAPI contract alignment', () => {
  it('keeps generated HealthResponseDto aligned with @ma3afer/shared HealthResponse', () => {
    expectTypeOf<OpenApiHealthDto>().toEqualTypeOf<HealthResponse>();
  });
});

describe('getApiBaseUrl', () => {
  it('prefers API_BASE_URL, falls back to NEXT_PUBLIC_API_BASE_URL, and trims trailing slashes', () => {
    expect(
      getApiBaseUrl({
        API_BASE_URL: 'https://internal.api.example///',
        NEXT_PUBLIC_API_BASE_URL: 'https://public.api.example',
      }),
    ).toBe('https://internal.api.example');

    expect(
      getApiBaseUrl({
        NEXT_PUBLIC_API_BASE_URL: 'https://api.mo3afer.com/',
      }),
    ).toBe('https://api.mo3afer.com');

    expect(getApiBaseUrl({})).toBe('http://127.0.0.1:3000');
  });
});

describe('fetchSystemHealth', () => {
  it('returns ok state when GET /health responds 200 with a valid healthy payload', async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;
      expect(url).toBe('http://api.test:3000/health');

      return new Response(
        JSON.stringify({
          status: 'ok',
          database: 'up',
          timestamp: '2026-11-30T12:00:00.000Z',
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      );
    };

    const result = await fetchSystemHealth({
      baseUrl: 'http://api.test:3000/',
      fetch: mockFetch,
    });

    expect(result).toEqual({
      state: 'ok',
      health: {
        status: 'ok',
        database: 'up',
        timestamp: '2026-11-30T12:00:00.000Z',
      },
    });
  });

  it('returns degraded state when GET /health responds 503 with database down', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          status: 'degraded',
          database: 'down',
          timestamp: '2026-11-30T12:05:00.000Z',
        }),
        {
          status: 503,
          headers: { 'content-type': 'application/json' },
        },
      );

    const result = await fetchSystemHealth({
      baseUrl: 'http://api.test:3000',
      fetch: mockFetch,
    });

    expect(result).toEqual({
      state: 'degraded',
      health: {
        status: 'degraded',
        database: 'down',
        timestamp: '2026-11-30T12:05:00.000Z',
      },
    });
  });

  it('returns degraded state when GET /health responds 200 ok but database is down', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          status: 'ok',
          database: 'down',
          timestamp: '2026-11-30T12:06:00.000Z',
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      );

    const result = await fetchSystemHealth({
      baseUrl: 'http://api.test:3000',
      fetch: mockFetch,
    });

    expect(result).toEqual({
      state: 'degraded',
      health: {
        status: 'ok',
        database: 'down',
        timestamp: '2026-11-30T12:06:00.000Z',
      },
    });
  });

  it('returns degraded state with database up when GET /health responds 503 degraded and database is up', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          status: 'degraded',
          database: 'up',
          timestamp: '2026-11-30T12:07:00.000Z',
        }),
        {
          status: 503,
          headers: { 'content-type': 'application/json' },
        },
      );

    const result = await fetchSystemHealth({
      baseUrl: 'http://api.test:3000',
      fetch: mockFetch,
    });

    expect(result).toEqual({
      state: 'degraded',
      health: {
        status: 'degraded',
        database: 'up',
        timestamp: '2026-11-30T12:07:00.000Z',
      },
    });
  });

  it('returns unreachable network_error without throwing when fetch rejects', async () => {
    const mockFetch: typeof fetch = async () => {
      throw new Error('ECONNREFUSED');
    };

    const result = await fetchSystemHealth({
      baseUrl: 'http://api.test:3000',
      fetch: mockFetch,
    });

    expect(result).toEqual({
      state: 'unreachable',
      reason: 'network_error',
    });
  });

  it('returns unreachable invalid_response when payload fails @ma3afer/shared schema validation', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ status: 'unknown' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });

    const result = await fetchSystemHealth({
      baseUrl: 'http://api.test:3000',
      fetch: mockFetch,
    });

    expect(result).toEqual({
      state: 'unreachable',
      reason: 'invalid_response',
    });
  });
});
