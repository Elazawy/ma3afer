import { z } from 'zod';
import { normalizeNumericInput } from './validation-helpers.js';

export const MAX_COMMISSION_RATE_BPS = 10_000;

export const PLATFORM_COMMISSION_ERROR_CODES = {
  TEACHER_NOT_FOUND: 'TEACHER_NOT_FOUND',
  TEACHER_NOT_APPROVED: 'TEACHER_NOT_APPROVED',
} as const;

export const commissionRateBpsSchema = z
  .int()
  .min(0)
  .max(MAX_COMMISSION_RATE_BPS);

export const setGlobalCommissionSchema = z.strictObject({
  commissionRateBps: commissionRateBpsSchema,
});
export type SetGlobalCommissionInput = z.infer<
  typeof setGlobalCommissionSchema
>;

export const setTeacherCommissionSchema = z.strictObject({
  commissionRateBps: commissionRateBpsSchema.nullable(),
});
export type SetTeacherCommissionInput = z.infer<
  typeof setTeacherCommissionSchema
>;

export const teacherCommissionSummarySchema = z.object({
  id: z.uuid(),
  displayName: z.string().nullable(),
  email: z.string().nullable(),
  overrideCommissionRateBps: commissionRateBpsSchema.nullable(),
  effectiveCommissionRateBps: commissionRateBpsSchema,
});
export type TeacherCommissionSummary = z.infer<
  typeof teacherCommissionSummarySchema
>;

export const platformCommissionSettingsSchema = z.object({
  globalCommissionRateBps: commissionRateBpsSchema,
  teachers: z.array(teacherCommissionSummarySchema),
});
export type PlatformCommissionSettings = z.infer<
  typeof platformCommissionSettingsSchema
>;

export const teacherPlatformCommissionResponseSchema = z.object({
  globalCommissionRateBps: commissionRateBpsSchema,
  teacher: teacherCommissionSummarySchema,
});
export type TeacherPlatformCommissionResponse = z.infer<
  typeof teacherPlatformCommissionResponseSchema
>;

/**
 * Formats basis points (`0..10000`) to a percentage string without floating-point drift
 * (e.g. `0` -> `"0"`, `1` -> `"0.01"`, `1250` -> `"12.5"`, `10000` -> `"100"`).
 */
export function formatCommissionRateBps(bps: number): string {
  if (!Number.isSafeInteger(bps) || bps < 0 || bps > MAX_COMMISSION_RATE_BPS) {
    throw new Error(
      `Commission rate bps must be an integer from 0 to ${MAX_COMMISSION_RATE_BPS}, received: ${bps}`,
    );
  }
  const whole = Math.floor(bps / 100);
  const frac = bps % 100;
  if (frac === 0) {
    return String(whole);
  }
  const trimmedFrac = String(frac).padStart(2, '0').replace(/0+$/, '');
  return `${whole}.${trimmedFrac}`;
}

export type ParsePercentInputResult =
  | { ok: true; bps: number }
  | {
      ok: false;
      reason: 'empty' | 'invalid_format' | 'out_of_range' | 'sub_bps';
    };

/**
 * Parses a percentage string (ASCII or Arabic-Indic digits) from `0%` through `100%`
 * representable in whole basis points (at most 2 decimal places).
 */
export function parsePercentInputToBps(raw: string): ParsePercentInputResult {
  const normalized = normalizeNumericInput(raw);
  if (normalized.length === 0) {
    return { ok: false, reason: 'empty' };
  }

  if (/^-\d+(?:\.\d+)?$/.test(normalized)) {
    return { ok: false, reason: 'out_of_range' };
  }

  const match = /^(\d+)(?:\.(\d+))?$/.exec(normalized);
  if (!match) {
    return { ok: false, reason: 'invalid_format' };
  }

  const wholePart = match[1] ?? '0';
  const fracPart = match[2] ?? '';
  if (fracPart.length > 2) {
    return { ok: false, reason: 'sub_bps' };
  }

  const trimmedWhole = wholePart.replace(/^0+/, '') || '0';
  if (trimmedWhole.length > 3) {
    return { ok: false, reason: 'out_of_range' };
  }

  const bps = Number(trimmedWhole) * 100 + Number(fracPart.padEnd(2, '0'));
  if (bps < 0 || bps > MAX_COMMISSION_RATE_BPS) {
    return { ok: false, reason: 'out_of_range' };
  }

  return { ok: true, bps };
}
