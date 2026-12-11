import type {
  DeviceLimitBlockedResponse,
  DeviceListResponse,
  SelfRemoveDeviceResponse,
} from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  fetchDeviceLimitStatus,
  fetchRegisteredDevices,
  removeRegisteredDevice,
  selfRemoveBlockedDevice,
  type OpenApiDeviceLimitBlockedResponseDto,
  type OpenApiDeviceListResponseDto,
  type OpenApiSelfRemoveDeviceResponseDto,
} from './devices';

describe('OpenAPI devices contract alignment', () => {
  it('keeps generated device DTOs aligned with @ma3afer/shared', () => {
    expectTypeOf<OpenApiDeviceListResponseDto>().toEqualTypeOf<DeviceListResponse>();
    expectTypeOf<OpenApiDeviceLimitBlockedResponseDto>().toEqualTypeOf<DeviceLimitBlockedResponse>();
    expectTypeOf<OpenApiSelfRemoveDeviceResponseDto>().toEqualTypeOf<SelfRemoveDeviceResponse>();
  });

  it('handles blocked device status, device list, and 30-day cooldown responses', async () => {
    const blockedRes = await fetchDeviceLimitStatus({
      baseUrl: 'http://localhost:3000',
      fetch: async () =>
        new Response(JSON.stringify({ code: 'DEVICE_CHALLENGE_REQUIRED' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        }),
    });
    expect(blockedRes).toEqual({ state: 'challenge_required' });

    const listPayload: DeviceListResponse = {
      exempt: false,
      maxDevices: 2,
      devices: [
        {
          id: '550e8400-e29b-41d4-a716-446655440010',
          label: 'Chrome · Windows',
          userAgent: 'Mozilla/5.0',
          lastActiveAt: '2026-12-11T10:00:00.000Z',
          createdAt: '2026-12-10T10:00:00.000Z',
          isCurrent: true,
        },
      ],
      canSelfRemove: true,
      lastSelfRemovedAt: null,
      nextSelfRemovalAvailableAt: null,
    };

    const listRes = await fetchRegisteredDevices({
      baseUrl: 'http://localhost:3000',
      fetch: async () =>
        new Response(JSON.stringify(listPayload), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    });
    expect(listRes).toEqual({ state: 'ok', data: listPayload });

    const cooldownRes = await selfRemoveBlockedDevice(
      '550e8400-e29b-41d4-a716-446655440010',
      {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(
            JSON.stringify({
              code: 'DEVICE_SELF_REMOVAL_COOLDOWN',
              message: 'يمكنك إزالة جهاز واحد فقط كل 30 يوماً',
              nextSelfRemovalAvailableAt: '2027-01-10T10:00:00.000Z',
            }),
            { status: 403, headers: { 'content-type': 'application/json' } },
          ),
      },
    );
    expect(cooldownRes).toEqual({
      ok: false,
      reason: 'cooldown',
      message: 'يمكنك إزالة جهاز واحد فقط كل 30 يوماً',
      nextAvailableAt: '2027-01-10T10:00:00.000Z',
    });

    const removedPayload: SelfRemoveDeviceResponse = {
      ok: true,
      removedDeviceId: '550e8400-e29b-41d4-a716-446655440010',
      removedCurrentDevice: true,
      lastSelfRemovedAt: '2026-12-11T10:05:00.000Z',
      nextSelfRemovalAvailableAt: '2027-01-10T10:05:00.000Z',
    };
    const deleteRes = await removeRegisteredDevice(
      '550e8400-e29b-41d4-a716-446655440010',
      {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(JSON.stringify(removedPayload), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      },
    );
    expect(deleteRes).toEqual({ ok: true, data: removedPayload });
  });
});
