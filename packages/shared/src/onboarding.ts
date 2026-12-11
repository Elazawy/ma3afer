import { z } from 'zod';
import { currentUserSchema } from './auth.js';
import {
  egyptianGovernorateSchema,
  gradeSummarySchema,
  trackItemSchema,
} from './catalog.js';
import { egyptianPhoneArSchema } from './phone.js';

export const ONBOARDING_ERROR_CODES = {
  ONBOARDING_REQUIRED: 'ONBOARDING_REQUIRED',
  ONBOARDING_ALREADY_COMPLETED: 'ONBOARDING_ALREADY_COMPLETED',
  INVALID_GRADE_TRACK: 'INVALID_GRADE_TRACK',
  ADMIN_ONBOARDING_NOT_APPLICABLE: 'ADMIN_ONBOARDING_NOT_APPLICABLE',
  ROLE_FORBIDDEN: 'ROLE_FORBIDDEN',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
} as const;

export type OnboardingErrorCode =
  (typeof ONBOARDING_ERROR_CODES)[keyof typeof ONBOARDING_ERROR_CODES];

const ARABIC_FULL_NAME_PATTERN =
  /^(?:[\u0621-\u064A\u0671][\u064B-\u065F\u0670]*)+(?:\s+(?:[\u0621-\u064A\u0671][\u064B-\u065F\u0670]*)+)+$/;
export const ARABIC_FULL_NAME_ERROR_AR =
  'يرجى إدخال الاسم الكامل باللغة العربية (الاسم الثنائي على الأقل).';

/**
 * Validates and normalizes an Arabic full name (at least two Arabic-letter words).
 */
export const arabicFullNameSchema = z
  .string({ error: ARABIC_FULL_NAME_ERROR_AR })
  .transform((value) => value.trim().replace(/\s+/g, ' '))
  .refine(
    (value) =>
      value.length >= 3 &&
      value.length <= 120 &&
      ARABIC_FULL_NAME_PATTERN.test(value),
    {
      message: ARABIC_FULL_NAME_ERROR_AR,
    },
  );

export const studentOnboardingInputSchema = z.object({
  fullNameAr: arabicFullNameSchema,
  phone: egyptianPhoneArSchema,
  parentPhone: egyptianPhoneArSchema,
  gradeId: z.uuid({ error: 'يرجى اختيار الصف الدراسي.' }),
  trackId: z.uuid({ error: 'يرجى اختيار الشعبة أو المسار.' }),
  governorate: egyptianGovernorateSchema,
});
export type StudentOnboardingInput = z.infer<
  typeof studentOnboardingInputSchema
>;

export const studentProfileSchema = z.object({
  id: z.uuid(),
  fullNameAr: z.string(),
  phone: z.string(),
  phoneVerified: z.boolean(),
  parentPhone: z.string(),
  governorate: egyptianGovernorateSchema,
  governorateNameAr: z.string(),
  grade: gradeSummarySchema,
  track: trackItemSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type StudentProfile = z.infer<typeof studentProfileSchema>;

export const studentHomeResponseSchema = z.object({
  user: currentUserSchema,
  profile: studentProfileSchema,
  registeredDevicesCount: z.number().int().min(0),
  maxRegisteredDevices: z.number().int().positive(),
});
export type StudentHomeResponse = z.infer<typeof studentHomeResponseSchema>;

export const teacherOnboardingResponseSchema = z.object({
  user: currentUserSchema,
  nextRoute: z.literal('/teacher/apply'),
});
export type TeacherOnboardingResponse = z.infer<
  typeof teacherOnboardingResponseSchema
>;
