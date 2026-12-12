import { describe, expect, it } from 'vitest';
import {
  DEVICE_ERROR_CODES,
  DEVICE_SELF_REMOVAL_COOLDOWN_DAYS,
  DEVICE_SELF_REMOVAL_COOLDOWN_MS,
  MAX_STUDENT_REGISTERED_DEVICES,
  deviceIdentifierSchema,
  deviceLimitBlockedResponseSchema,
  deviceListResponseSchema,
  selfRemoveDeviceInputSchema,
  selfRemoveDeviceResponseSchema,
} from './devices.js';

describe('Registered Device contracts', () => {
  it('defines device cap and 30-day cooldown constants', () => {
    expect(MAX_STUDENT_REGISTERED_DEVICES).toBe(2);
    expect(DEVICE_SELF_REMOVAL_COOLDOWN_DAYS).toBe(30);
    expect(DEVICE_SELF_REMOVAL_COOLDOWN_MS).toBe(30 * 24 * 60 * 60 * 1000);
    expect(DEVICE_ERROR_CODES.DEVICE_LIMIT_REACHED).toBe(
      'DEVICE_LIMIT_REACHED',
    );
  });

  it('validates device identifier format', () => {
    expect(
      deviceIdentifierSchema.parse('550e8400-e29b-41d4-a716-446655440000'),
    ).toBe('550e8400-e29b-41d4-a716-446655440000');
    expect(deviceIdentifierSchema.safeParse('short').success).toBe(false);
    expect(deviceIdentifierSchema.safeParse('invalid spaces!@#$').success).toBe(
      false,
    );
  });

  it('validates device list, blocked payload, and self-removal payloads', () => {
    const sampleDevice = {
      id: '550e8400-e29b-41d4-a716-446655440010',
      label: 'Chrome · Windows',
      userAgent: 'Mozilla/5.0',
      lastActiveAt: '2026-12-11T10:00:00.000Z',
      createdAt: '2026-12-10T10:00:00.000Z',
      isCurrent: true,
    };

    expect(
      deviceListResponseSchema.parse({
        exempt: false,
        maxDevices: 2,
        devices: [sampleDevice],
        canSelfRemove: true,
        lastSelfRemovedAt: null,
        nextSelfRemovalAvailableAt: null,
      }).devices,
    ).toHaveLength(1);

    expect(
      deviceLimitBlockedResponseSchema.parse({
        code: 'DEVICE_LIMIT_REACHED',
        message: 'تم بلوغ الحد الأقصى للأجهزة المسجلة',
        maxDevices: 2,
        activeDevices: [sampleDevice],
        canSelfRemove: true,
        lastSelfRemovedAt: null,
        nextSelfRemovalAvailableAt: null,
        canSignInNow: false,
      }).code,
    ).toBe('DEVICE_LIMIT_REACHED');

    expect(
      selfRemoveDeviceInputSchema.parse({
        deviceId: '550e8400-e29b-41d4-a716-446655440010',
      }).deviceId,
    ).toBe('550e8400-e29b-41d4-a716-446655440010');

    expect(
      selfRemoveDeviceResponseSchema.parse({
        ok: true,
        removedDeviceId: '550e8400-e29b-41d4-a716-446655440010',
        removedCurrentDevice: false,
        lastSelfRemovedAt: '2026-12-11T10:05:00.000Z',
        nextSelfRemovalAvailableAt: '2027-01-10T10:05:00.000Z',
      }).ok,
    ).toBe(true);
  });
});
