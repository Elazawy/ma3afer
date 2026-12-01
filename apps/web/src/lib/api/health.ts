import { healthResponseSchema, type HealthResponse } from '@ma3afer/shared';
import { createApiClient, type ApiClientOptions } from './client';
import type { components } from './generated/schema';

export type OpenApiHealthDto = components['schemas']['HealthResponseDto'];

export type SystemHealthResult =
  | { state: 'ok'; health: HealthResponse }
  | { state: 'degraded'; health: HealthResponse }
  | {
      state: 'unreachable';
      reason: 'network_error' | 'invalid_response' | 'unexpected_status';
    };

export interface FetchSystemHealthOptions extends ApiClientOptions {
  timeoutMs?: number;
}

const DEFAULT_HEALTH_TIMEOUT_MS = 3000;

export async function fetchSystemHealth(
  options: FetchSystemHealthOptions = {},
): Promise<SystemHealthResult> {
  const client = createApiClient({
    baseUrl: options.baseUrl,
    fetch: options.fetch,
  });

  try {
    const { data, error, response } = await client.GET('/health', {
      cache: 'no-store',
      signal: AbortSignal.timeout(
        options.timeoutMs ?? DEFAULT_HEALTH_TIMEOUT_MS,
      ),
    });

    const rawPayload: unknown = data ?? error;
    const parsed = healthResponseSchema.safeParse(rawPayload);

    if (!parsed.success) {
      return { state: 'unreachable', reason: 'invalid_response' };
    }

    if (
      response.status === 200 &&
      parsed.data.status === 'ok' &&
      parsed.data.database === 'up'
    ) {
      return { state: 'ok', health: parsed.data };
    }

    if (
      response.status === 503 ||
      parsed.data.status === 'degraded' ||
      parsed.data.database === 'down'
    ) {
      return { state: 'degraded', health: parsed.data };
    }

    return { state: 'unreachable', reason: 'unexpected_status' };
  } catch {
    return { state: 'unreachable', reason: 'network_error' };
  }
}
