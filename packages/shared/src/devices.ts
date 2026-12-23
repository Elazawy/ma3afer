import { z } from 'zod';

export const MAX_STUDENT_REGISTERED_DEVICES = 2;
export const DEVICE_SELF_REMOVAL_COOLDOWN_DAYS = 30;
export const DEVICE_SELF_REMOVAL_COOLDOWN_MS =
  DEVICE_SELF_REMOVAL_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

export const DEVICE_ERROR_CODES = {
  DEVICE_LIMIT_REACHED: 'DEVICE_LIMIT_REACHED',
  DEVICE_SELF_REMOVAL_COOLDOWN: 'DEVICE_SELF_REMOVAL_COOLDOWN',
  DEVICE_NOT_FOUND: 'DEVICE_NOT_FOUND',
  DEVICE_CHALLENGE_REQUIRED: 'DEVICE_CHALLENGE_REQUIRED',
} as const;

export type DeviceErrorCode =
  (typeof DEVICE_ERROR_CODES)[keyof typeof DEVICE_ERROR_CODES];

export const deviceIdentifierSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{16,128}$/, {
    error: 'معرّف الجهاز غير صالح.',
  });

export const registeredDeviceSchema = z.object({
  id: z.uuid(),
  label: z.string(),
  userAgent: z.string().nullable(),
  lastActiveAt: z.string(),
  createdAt: z.string(),
  isCurrent: z.boolean(),
});
export type RegisteredDevice = z.infer<typeof registeredDeviceSchema>;

export const deviceListResponseSchema = z.object({
  exempt: z.boolean(),
  maxDevices: z.number().int().positive(),
  devices: z.array(registeredDeviceSchema),
  canSelfRemove: z.boolean(),
  lastSelfRemovedAt: z.string().nullable(),
  nextSelfRemovalAvailableAt: z.string().nullable(),
});
export type DeviceListResponse = z.infer<typeof deviceListResponseSchema>;

export const deviceLimitBlockedResponseSchema = z.object({
  code: z.literal(DEVICE_ERROR_CODES.DEVICE_LIMIT_REACHED),
  message: z.string(),
  maxDevices: z.number().int().positive(),
  activeDevices: z.array(registeredDeviceSchema),
  canSelfRemove: z.boolean(),
  lastSelfRemovedAt: z.string().nullable(),
  nextSelfRemovalAvailableAt: z.string().nullable(),
  canSignInNow: z.boolean(),
});
export type DeviceLimitBlockedResponse = z.infer<
  typeof deviceLimitBlockedResponseSchema
>;

export const deviceIdSchema = z
  .uuid({ error: 'معرّف الجهاز غير صالح.' })
  .toLowerCase();

export const selfRemoveDeviceInputSchema = z.object({
  deviceId: deviceIdSchema,
});
export type SelfRemoveDeviceInput = z.infer<typeof selfRemoveDeviceInputSchema>;

export const selfRemoveDeviceResponseSchema = z.object({
  ok: z.literal(true),
  removedDeviceId: z.uuid(),
  removedCurrentDevice: z.boolean(),
  lastSelfRemovedAt: z.string().nullable(),
  nextSelfRemovalAvailableAt: z.string().nullable(),
});
export type SelfRemoveDeviceResponse = z.infer<
  typeof selfRemoveDeviceResponseSchema
>;

export const STUDENT_DEVICE_QUERY_MAX_LENGTH = 254;
export const studentDeviceSearchSchema = z.object({
  query: z.string().trim().min(1).max(STUDENT_DEVICE_QUERY_MAX_LENGTH),
});

const deviceRegistrationSchema = z.strictObject({
  id: deviceIdSchema,
  registrationVersion: z.int32().positive(),
});

export const phoneConflictSchema = z.object({
  claimId: z.uuid(),
  holderId: z.uuid(),
  holderName: z.string(),
  holderEmail: z.string().nullable(),
});
export type PhoneConflict = z.infer<typeof phoneConflictSchema>;

export const studentDeviceAccountSchema = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  phoneVerified: z.boolean(),
  phoneConflict: phoneConflictSchema.nullable(),
  devices: z.array(
    deviceRegistrationSchema.extend({
      label: z.string(),
      lastActiveAt: z.string(),
    }),
  ),
});
export type StudentDeviceAccount = z.infer<typeof studentDeviceAccountSchema>;

export const studentDeviceSearchResultSchema = z.object({
  students: z.array(studentDeviceAccountSchema),
  hasMore: z.boolean(),
});
export type StudentDeviceSearchResult = z.infer<
  typeof studentDeviceSearchResultSchema
>;

export const resetStudentDevicesSchema = z.strictObject({
  studentId: z.uuid(),
  devices: z
    .array(deviceRegistrationSchema)
    .min(1)
    .max(MAX_STUDENT_REGISTERED_DEVICES)
    .refine(
      (devices) =>
        new Set(devices.map((device) => device.id)).size === devices.length,
      'اختر كل جهاز مرة واحدة.',
    ),
});
export type ResetStudentDevices = z.infer<typeof resetStudentDevicesSchema>;
