import { z } from 'zod';
import { piastersSchema } from './money.js';
import { MAX_COMMISSION_RATE_BPS } from './platform-commission.js';
import { normalizeNumericInput } from './validation-helpers.js';
import { purchaseStatusSchema } from './wallet.js';

export const DEFAULT_EARNING_HOLD_DAYS = 7;
export const MIN_EARNING_HOLD_DAYS = 3;
export const MAX_EARNING_HOLD_DAYS = 365;
export const REFUND_WINDOW_DAYS = 3;
export const REFUND_WINDOW_MS = REFUND_WINDOW_DAYS * 24 * 60 * 60 * 1000;
export const MIN_REFUND_WATCH_THRESHOLD_PERCENT = 1;
export const MAX_REFUND_WATCH_THRESHOLD_PERCENT = 100;
export const MAX_REFUND_RECEIPT_QUERY_LENGTH = 64;

export const REFUND_ERROR_CODES = {
  PURCHASE_NOT_FOUND: 'PURCHASE_NOT_FOUND',
  SALE_MISMATCH: 'SALE_MISMATCH',
  CONTENT_CODE_NOT_REFUNDABLE: 'CONTENT_CODE_NOT_REFUNDABLE',
} as const;

export type RefundErrorCode =
  (typeof REFUND_ERROR_CODES)[keyof typeof REFUND_ERROR_CODES];

export const REFUND_INELIGIBILITY_REASONS = [
  'ALREADY_REFUNDED',
  'CONTENT_CODE_REDEMPTION',
  'EARNING_ALREADY_SETTLED',
  'REFUND_WINDOW_EXPIRED',
  'WATCH_THRESHOLD_NOT_CONFIGURED',
  'MISSING_VIDEO_DURATION',
  'WATCH_THRESHOLD_REACHED',
] as const;

export type RefundIneligibilityReason =
  (typeof REFUND_INELIGIBILITY_REASONS)[number];

export const REFUND_ELIGIBILITY_REASONS = [
  'ELIGIBLE',
  ...REFUND_INELIGIBILITY_REASONS,
] as const;

export type RefundEligibilityReason =
  (typeof REFUND_ELIGIBILITY_REASONS)[number];

export const REFUND_TARGET_TYPES = ['LECTURE', 'PACKAGE'] as const;
export type RefundTargetType = (typeof REFUND_TARGET_TYPES)[number];

export const earningHoldDaysSchema = z
  .int()
  .min(MIN_EARNING_HOLD_DAYS)
  .max(MAX_EARNING_HOLD_DAYS);

export const refundWatchThresholdPercentSchema = z
  .int()
  .min(MIN_REFUND_WATCH_THRESHOLD_PERCENT)
  .max(MAX_REFUND_WATCH_THRESHOLD_PERCENT);

export const refundPolicySettingsSchema = z.object({
  earningHoldDays: earningHoldDaysSchema,
  refundWatchThresholdPercent: refundWatchThresholdPercentSchema.nullable(),
});
export type RefundPolicySettings = z.infer<typeof refundPolicySettingsSchema>;

export const updateRefundPolicySchema = z.strictObject({
  earningHoldDays: earningHoldDaysSchema,
  refundWatchThresholdPercent: refundWatchThresholdPercentSchema.nullable(),
});
export type UpdateRefundPolicyInput = z.infer<typeof updateRefundPolicySchema>;

export const refundReceiptQuerySchema = z.strictObject({
  receipt: z.string().trim().min(1).max(MAX_REFUND_RECEIPT_QUERY_LENGTH),
});
export type RefundReceiptQuery = z.infer<typeof refundReceiptQuerySchema>;

export const refundWatchCoverageSchema = z.object({
  watchedPercent: z.int().min(0).max(100).nullable(),
  watchedPercentBps: z.int().min(0).max(10_000).nullable(),
  watchedMs: z.int().nonnegative(),
  knownDurationMs: z.int().nonnegative(),
  videoCount: z.int().nonnegative(),
  missingDurationVideoCount: z.int().nonnegative(),
  coverageDeterminable: z.boolean(),
  hasOverlappingAccess: z.boolean(),
  overlappingLectureCount: z.int().nonnegative(),
});
export type RefundWatchCoverage = z.infer<typeof refundWatchCoverageSchema>;

export const confirmRefundSchema = z.strictObject({ purchaseId: z.uuid() });
export type ConfirmRefundInput = z.infer<typeof confirmRefundSchema>;

export const refundEligibilityResponseSchema = z.object({
  eligible: z.boolean(),
  reasonCode: z.enum(REFUND_ELIGIBILITY_REASONS),
  ineligibilityReasons: z.array(z.enum(REFUND_INELIGIBILITY_REASONS)),
  evaluatedAt: z.iso.datetime(),
  refund: z
    .object({
      transactionId: z.uuid(),
      adminId: z.uuid(),
      refundedAt: z.iso.datetime(),
    })
    .optional(),
  purchase: z.object({
    id: z.uuid(),
    receiptTransactionId: z.uuid(),
    entitlementId: z.uuid(),
    status: purchaseStatusSchema,
    pricePiasters: piastersSchema,
    commissionRateBps: z.int().min(0).max(MAX_COMMISSION_RATE_BPS),
    commissionPiasters: z.int().nonnegative(),
    earningPiasters: z.int().nonnegative(),
    purchasedAt: z.iso.datetime(),
    refundWindowEndsAt: z.iso.datetime(),
    withinRefundWindow: z.boolean(),
    earningSettled: z.boolean(),
    settledAt: z.iso.datetime().nullable(),
  }),
  student: z.object({
    id: z.uuid(),
    fullNameAr: z.string(),
    email: z.string().nullable(),
    verifiedPhone: z.string().nullable(),
  }),
  teacher: z.object({
    id: z.uuid(),
    displayName: z.string().nullable(),
    email: z.string().nullable(),
  }),
  target: z.object({
    type: z.enum(REFUND_TARGET_TYPES),
    id: z.uuid(),
    title: z.string(),
    recordedTitle: z.string(),
    courseId: z.uuid(),
    courseTitle: z.string(),
    lectureCount: z.int().nonnegative(),
  }),
  policy: z.object({
    earningHoldDays: earningHoldDaysSchema,
    refundWindowDays: z.literal(REFUND_WINDOW_DAYS),
    refundWatchThresholdPercent: refundWatchThresholdPercentSchema.nullable(),
  }),
  watchCoverage: refundWatchCoverageSchema,
});
export type RefundEligibilityResponse = z.infer<
  typeof refundEligibilityResponseSchema
>;

export type ParseEarningHoldDaysResult =
  | { ok: true; days: number }
  | {
      ok: false;
      reason: 'empty' | 'invalid_format' | 'below_minimum' | 'above_maximum';
    };

export function parseEarningHoldDaysInput(
  raw: string,
): ParseEarningHoldDaysResult {
  const normalized = normalizeNumericInput(raw);
  if (normalized.length === 0) {
    return { ok: false, reason: 'empty' };
  }
  if (!/^\d+$/.test(normalized)) {
    return { ok: false, reason: 'invalid_format' };
  }
  const days = Number(normalized);
  if (!Number.isSafeInteger(days)) {
    return { ok: false, reason: 'above_maximum' };
  }
  if (days < MIN_EARNING_HOLD_DAYS) {
    return { ok: false, reason: 'below_minimum' };
  }
  if (days > MAX_EARNING_HOLD_DAYS) {
    return { ok: false, reason: 'above_maximum' };
  }
  return { ok: true, days };
}

export type ParseRefundWatchThresholdResult =
  | { ok: true; percent: number | null }
  | { ok: false; reason: 'invalid_format' | 'out_of_range' };

export function parseRefundWatchThresholdInput(
  raw: string,
): ParseRefundWatchThresholdResult {
  const normalized = normalizeNumericInput(raw);
  if (normalized.length === 0) {
    return { ok: true, percent: null };
  }
  if (/^-\d+$/.test(normalized)) {
    return { ok: false, reason: 'out_of_range' };
  }
  if (!/^\d+$/.test(normalized)) {
    return { ok: false, reason: 'invalid_format' };
  }
  const percent = Number(normalized);
  if (
    !Number.isSafeInteger(percent) ||
    percent < MIN_REFUND_WATCH_THRESHOLD_PERCENT ||
    percent > MAX_REFUND_WATCH_THRESHOLD_PERCENT
  ) {
    return { ok: false, reason: 'out_of_range' };
  }
  return { ok: true, percent };
}

export function formatWatchPercentBps(bps: number): string {
  if (!Number.isSafeInteger(bps) || bps < 0 || bps > 10_000) {
    throw new Error(
      `Watch percent bps must be an integer from 0 to 10000, received: ${bps}`,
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
