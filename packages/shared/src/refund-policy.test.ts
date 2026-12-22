import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EARNING_HOLD_DAYS,
  MAX_EARNING_HOLD_DAYS,
  MAX_REFUND_WATCH_THRESHOLD_PERCENT,
  MIN_EARNING_HOLD_DAYS,
  MIN_REFUND_WATCH_THRESHOLD_PERCENT,
  REFUND_WINDOW_DAYS,
  REFUND_WINDOW_MS,
  formatWatchPercentBps,
  parseEarningHoldDaysInput,
  parseRefundWatchThresholdInput,
  refundEligibilityResponseSchema,
  refundPolicySettingsSchema,
  refundReceiptQuerySchema,
  updateRefundPolicySchema,
} from './refund-policy.js';

describe('refund-policy shared contracts', () => {
  it('exposes the 7-day default hold, 3-day minimum hold, and 3-day refund window', () => {
    expect(DEFAULT_EARNING_HOLD_DAYS).toBe(7);
    expect(MIN_EARNING_HOLD_DAYS).toBe(3);
    expect(MAX_EARNING_HOLD_DAYS).toBe(365);
    expect(REFUND_WINDOW_DAYS).toBe(3);
    expect(REFUND_WINDOW_MS).toBe(3 * 24 * 60 * 60 * 1000);
    expect(MIN_REFUND_WATCH_THRESHOLD_PERCENT).toBe(1);
    expect(MAX_REFUND_WATCH_THRESHOLD_PERCENT).toBe(100);
  });

  it('validates Earning hold days and Refund watch threshold updates', () => {
    expect(
      updateRefundPolicySchema.parse({
        earningHoldDays: 7,
        refundWatchThresholdPercent: null,
      }),
    ).toEqual({
      earningHoldDays: 7,
      refundWatchThresholdPercent: null,
    });

    expect(
      updateRefundPolicySchema.parse({
        earningHoldDays: 3,
        refundWatchThresholdPercent: 1,
      }),
    ).toEqual({
      earningHoldDays: 3,
      refundWatchThresholdPercent: 1,
    });

    expect(
      updateRefundPolicySchema.parse({
        earningHoldDays: 365,
        refundWatchThresholdPercent: 100,
      }),
    ).toEqual({
      earningHoldDays: 365,
      refundWatchThresholdPercent: 100,
    });

    for (const invalid of [
      { earningHoldDays: 2, refundWatchThresholdPercent: 20 },
      { earningHoldDays: 0, refundWatchThresholdPercent: 20 },
      { earningHoldDays: -1, refundWatchThresholdPercent: 20 },
      { earningHoldDays: 3.5, refundWatchThresholdPercent: 20 },
      { earningHoldDays: 366, refundWatchThresholdPercent: 20 },
      { earningHoldDays: 7, refundWatchThresholdPercent: 0 },
      { earningHoldDays: 7, refundWatchThresholdPercent: -5 },
      { earningHoldDays: 7, refundWatchThresholdPercent: 101 },
      { earningHoldDays: 7, refundWatchThresholdPercent: 12.5 },
      { earningHoldDays: 7, refundWatchThresholdPercent: 20, extra: true },
    ]) {
      expect(updateRefundPolicySchema.safeParse(invalid).success).toBe(false);
    }

    expect(
      refundPolicySettingsSchema.parse({
        earningHoldDays: 7,
        refundWatchThresholdPercent: null,
      }),
    ).toEqual({
      earningHoldDays: 7,
      refundWatchThresholdPercent: null,
    });
  });

  it('validates receipt lookup query strings', () => {
    expect(
      refundReceiptQuerySchema.parse({
        receipt: '  550e8400-e29b-41d4-a716-446655440000  ',
      }),
    ).toEqual({
      receipt: '550e8400-e29b-41d4-a716-446655440000',
    });

    expect(refundReceiptQuerySchema.safeParse({ receipt: '   ' }).success).toBe(
      false,
    );
    expect(
      refundReceiptQuerySchema.safeParse({ receipt: 'A'.repeat(65) }).success,
    ).toBe(false);
  });

  it('parses Earning hold days with ASCII and Arabic-Indic digits', () => {
    expect(parseEarningHoldDaysInput('7')).toEqual({ ok: true, days: 7 });
    expect(parseEarningHoldDaysInput(' ٣ ')).toEqual({ ok: true, days: 3 });
    expect(parseEarningHoldDaysInput('٣٦٥')).toEqual({ ok: true, days: 365 });
    expect(parseEarningHoldDaysInput('')).toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(parseEarningHoldDaysInput('   ')).toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(parseEarningHoldDaysInput('2')).toEqual({
      ok: false,
      reason: 'below_minimum',
    });
    expect(parseEarningHoldDaysInput('0')).toEqual({
      ok: false,
      reason: 'below_minimum',
    });
    expect(parseEarningHoldDaysInput('366')).toEqual({
      ok: false,
      reason: 'above_maximum',
    });
    expect(parseEarningHoldDaysInput('-3')).toEqual({
      ok: false,
      reason: 'invalid_format',
    });
    expect(parseEarningHoldDaysInput('3.5')).toEqual({
      ok: false,
      reason: 'invalid_format',
    });
    expect(parseEarningHoldDaysInput('abc')).toEqual({
      ok: false,
      reason: 'invalid_format',
    });
  });

  it('parses Refund watch threshold percent with blank allowed as unconfigured', () => {
    expect(parseRefundWatchThresholdInput('')).toEqual({
      ok: true,
      percent: null,
    });
    expect(parseRefundWatchThresholdInput('   ')).toEqual({
      ok: true,
      percent: null,
    });
    expect(parseRefundWatchThresholdInput('25')).toEqual({
      ok: true,
      percent: 25,
    });
    expect(parseRefundWatchThresholdInput(' ٢٥ ')).toEqual({
      ok: true,
      percent: 25,
    });
    expect(parseRefundWatchThresholdInput('1')).toEqual({
      ok: true,
      percent: 1,
    });
    expect(parseRefundWatchThresholdInput('100')).toEqual({
      ok: true,
      percent: 100,
    });
    expect(parseRefundWatchThresholdInput('0')).toEqual({
      ok: false,
      reason: 'out_of_range',
    });
    expect(parseRefundWatchThresholdInput('101')).toEqual({
      ok: false,
      reason: 'out_of_range',
    });
    expect(parseRefundWatchThresholdInput('-1')).toEqual({
      ok: false,
      reason: 'out_of_range',
    });
    expect(parseRefundWatchThresholdInput('12.5')).toEqual({
      ok: false,
      reason: 'invalid_format',
    });
    expect(parseRefundWatchThresholdInput('abc')).toEqual({
      ok: false,
      reason: 'invalid_format',
    });
  });

  it('formats watch coverage basis points without floating-point drift', () => {
    expect(formatWatchPercentBps(0)).toBe('0');
    expect(formatWatchPercentBps(50)).toBe('0.5');
    expect(formatWatchPercentBps(1999)).toBe('19.99');
    expect(formatWatchPercentBps(2000)).toBe('20');
    expect(formatWatchPercentBps(10_000)).toBe('100');
    expect(() => formatWatchPercentBps(-1)).toThrow();
    expect(() => formatWatchPercentBps(10_001)).toThrow();
    expect(() => formatWatchPercentBps(12.5)).toThrow();
  });

  it('parses eligible and indeterminate Refund eligibility responses', () => {
    const base = {
      eligible: true,
      reasonCode: 'ELIGIBLE' as const,
      ineligibilityReasons: [],
      evaluatedAt: '2026-12-22T12:00:00.000Z',
      purchase: {
        id: '550e8400-e29b-41d4-a716-446655440001',
        receiptTransactionId: '550e8400-e29b-41d4-a716-446655440002',
        entitlementId: '550e8400-e29b-41d4-a716-446655440003',
        status: 'COMPLETED' as const,
        pricePiasters: 3005,
        commissionRateBps: 1000,
        commissionPiasters: 301,
        earningPiasters: 2704,
        purchasedAt: '2026-12-20T12:00:00.000Z',
        refundWindowEndsAt: '2026-12-23T12:00:00.000Z',
        withinRefundWindow: true,
        earningSettled: false,
        settledAt: null,
      },
      student: {
        id: '550e8400-e29b-41d4-a716-446655440004',
        fullNameAr: 'يوسف خالد',
        email: 'student@mo3afer.com',
        verifiedPhone: '01012345678',
      },
      teacher: {
        id: '550e8400-e29b-41d4-a716-446655440005',
        displayName: 'أ. أحمد',
        email: 'teacher@mo3afer.com',
      },
      target: {
        type: 'LECTURE' as const,
        id: '550e8400-e29b-41d4-a716-446655440006',
        title: 'السرعة',
        recordedTitle: 'السرعة',
        courseId: '550e8400-e29b-41d4-a716-446655440007',
        courseTitle: 'الفيزياء',
        lectureCount: 1,
      },
      policy: {
        earningHoldDays: 7,
        refundWindowDays: 3 as const,
        refundWatchThresholdPercent: 25,
      },
      watchCoverage: {
        watchedPercent: 19,
        watchedPercentBps: 1999,
        watchedMs: 19_999,
        knownDurationMs: 100_000,
        videoCount: 1,
        missingDurationVideoCount: 0,
        coverageDeterminable: true,
        hasOverlappingAccess: false,
        overlappingLectureCount: 0,
      },
    };

    expect(refundEligibilityResponseSchema.parse(base).eligible).toBe(true);

    const missingDuration = {
      ...base,
      eligible: false,
      reasonCode: 'MISSING_VIDEO_DURATION' as const,
      ineligibilityReasons: ['MISSING_VIDEO_DURATION' as const],
      watchCoverage: {
        ...base.watchCoverage,
        watchedPercent: null,
        watchedPercentBps: null,
        missingDurationVideoCount: 1,
        coverageDeterminable: false,
      },
    };

    expect(
      refundEligibilityResponseSchema.parse(missingDuration).watchCoverage
        .watchedPercent,
    ).toBeNull();
  });
});
