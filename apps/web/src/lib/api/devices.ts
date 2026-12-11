import {
  DEVICE_ERROR_CODES,
  deviceLimitBlockedResponseSchema,
  deviceListResponseSchema,
  selfRemoveDeviceResponseSchema,
  type DeviceLimitBlockedResponse,
  type DeviceListResponse,
  type SelfRemoveDeviceResponse,
} from '@ma3afer/shared';
import type { AuthRequestOptions } from './auth';
import { createApiClient, getBrowserApiBaseUrl } from './client';
import type { components } from './generated/schema';

export type OpenApiDeviceListResponseDto =
  components['schemas']['DeviceListResponseDto'];
export type OpenApiDeviceLimitBlockedResponseDto =
  components['schemas']['DeviceLimitBlockedResponseDto'];
export type OpenApiSelfRemoveDeviceResponseDto =
  components['schemas']['SelfRemoveDeviceResponseDto'];

export type DeviceLimitStatusResult =
  | { state: 'ok'; data: DeviceLimitBlockedResponse }
  | { state: 'challenge_required' }
  | { state: 'error' };

export type DeviceListFetchResult =
  | { state: 'ok'; data: DeviceListResponse }
  | { state: 'unauthenticated' }
  | { state: 'onboarding_required' }
  | { state: 'error' };

export type SelfRemoveDeviceResult =
  | { ok: true; data: SelfRemoveDeviceResponse }
  | {
      ok: false;
      reason: 'cooldown';
      message: string;
      nextAvailableAt: string | null;
    }
  | {
      ok: false;
      reason: 'unauthenticated' | 'not_found' | 'error';
      message?: string;
    };

const DEFAULT_TIMEOUT_MS = 5000;

function resolveBaseUrl(baseUrl?: string): string {
  return (baseUrl ?? getBrowserApiBaseUrl()).trim().replace(/\/+$/, '');
}

function readErrorMeta(raw: unknown): {
  code?: string;
  message?: string;
  nextSelfRemovalAvailableAt?: string | null;
} {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  return {
    code: typeof obj.code === 'string' ? obj.code : undefined,
    message: typeof obj.message === 'string' ? obj.message : undefined,
    nextSelfRemovalAvailableAt:
      typeof obj.nextSelfRemovalAvailableAt === 'string'
        ? obj.nextSelfRemovalAvailableAt
        : null,
  };
}

/**
 * Fetches the 2 active Registered Devices and cooldown status for a blocked-device session.
 */
export async function fetchDeviceLimitStatus(
  options: AuthRequestOptions = {},
): Promise<DeviceLimitStatusResult> {
  const client = createApiClient({
    baseUrl: resolveBaseUrl(options.baseUrl),
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });

  try {
    const { data, response } = await client.GET('/auth/device-limit', {
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });

    if (response.status === 200) {
      const parsed = deviceLimitBlockedResponseSchema.safeParse(data);
      return parsed.success
        ? { state: 'ok', data: parsed.data }
        : { state: 'error' };
    }

    if (response.status === 401) {
      return { state: 'challenge_required' };
    }

    return { state: 'error' };
  } catch {
    return { state: 'error' };
  }
}

async function executeSelfRemoveRequest(
  call: () => Promise<{
    data?: unknown;
    error?: unknown;
    response: Response;
  }>,
): Promise<SelfRemoveDeviceResult> {
  try {
    const { data, error, response } = await call();

    if (response.status === 200) {
      return {
        ok: true,
        data: selfRemoveDeviceResponseSchema.parse(data),
      };
    }

    if (response.status === 401) {
      return { ok: false, reason: 'unauthenticated' };
    }

    const meta = readErrorMeta(error);
    if (
      response.status === 403 &&
      meta.code === DEVICE_ERROR_CODES.DEVICE_SELF_REMOVAL_COOLDOWN
    ) {
      return {
        ok: false,
        reason: 'cooldown',
        message: meta.message ?? '',
        nextAvailableAt: meta.nextSelfRemovalAvailableAt ?? null,
      };
    }

    if (response.status === 404) {
      return { ok: false, reason: 'not_found', message: meta.message };
    }

    return { ok: false, reason: 'error', message: meta.message };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

/**
 * Self-removes 1 Registered Device from the blocked-device challenge session.
 */
export function selfRemoveBlockedDevice(
  deviceId: string,
  options: AuthRequestOptions = {},
): Promise<SelfRemoveDeviceResult> {
  const client = createApiClient({
    baseUrl: resolveBaseUrl(options.baseUrl),
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });

  return executeSelfRemoveRequest(() =>
    client.POST('/auth/device-limit/self-remove', {
      body: { deviceId },
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    }),
  );
}

/**
 * Fetches active Registered Devices and cooldown status for the signed-in user (`GET /devices`).
 */
export async function fetchRegisteredDevices(
  options: AuthRequestOptions = {},
): Promise<DeviceListFetchResult> {
  const client = createApiClient({
    baseUrl: resolveBaseUrl(options.baseUrl),
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });

  try {
    const { data, error, response } = await client.GET('/devices', {
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });

    if (response.status === 200) {
      const parsed = deviceListResponseSchema.safeParse(data);
      return parsed.success
        ? { state: 'ok', data: parsed.data }
        : { state: 'error' };
    }

    if (response.status === 401) {
      return { state: 'unauthenticated' };
    }

    if (response.status === 403) {
      const meta = readErrorMeta(error);
      if (meta.code === 'ONBOARDING_REQUIRED') {
        return { state: 'onboarding_required' };
      }
    }

    return { state: 'error' };
  } catch {
    return { state: 'error' };
  }
}

/**
 * Self-removes 1 Registered Device from Student account settings (`DELETE /devices/{deviceId}`).
 */
export function removeRegisteredDevice(
  deviceId: string,
  options: AuthRequestOptions = {},
): Promise<SelfRemoveDeviceResult> {
  const client = createApiClient({
    baseUrl: resolveBaseUrl(options.baseUrl),
    fetch: options.fetch,
    credentials: options.credentials ?? 'include',
  });

  return executeSelfRemoveRequest(() =>
    client.DELETE('/devices/{deviceId}', {
      params: { path: { deviceId } },
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    }),
  );
}
