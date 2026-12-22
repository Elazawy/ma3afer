import {
  computeWatchCoverage,
  evaluatePurchaseRefundEligibility,
  hasWatchedSegments,
  isWatchCoverageBelowThreshold,
} from './refund-eligibility';

describe('refund-eligibility pure domain logic', () => {
  describe('hasWatchedSegments', () => {
    it('returns true only when at least one valid positive interval exists', () => {
      expect(hasWatchedSegments(null)).toBe(false);
      expect(hasWatchedSegments(undefined)).toBe(false);
      expect(hasWatchedSegments([])).toBe(false);
      expect(hasWatchedSegments([{ startMs: 1000, endMs: 1000 }])).toBe(false);
      expect(hasWatchedSegments([{ startMs: 2000, endMs: 1000 }])).toBe(false);
      expect(hasWatchedSegments([{ startMs: 0, endMs: 1 }])).toBe(true);
    });
  });

  describe('computeWatchCoverage', () => {
    it('computes duration-weighted coverage across multiple Videos', () => {
      // Video 1: 100s, watched 50s (50%); Video 2: 900s, watched 0s (0%)
      // Duration-weighted total = 50s / 1000s = 5% (not 25% unweighted average).
      const coverage = computeWatchCoverage([
        {
          durationSeconds: 100,
          segments: [{ startMs: 0, endMs: 50_000 }],
        },
        {
          durationSeconds: 900,
          segments: [],
        },
      ]);

      expect(coverage).toEqual({
        watchedPercent: 5,
        watchedPercentBps: 500,
        watchedMs: 50_000,
        knownDurationMs: 1_000_000,
        videoCount: 2,
        missingDurationVideoCount: 0,
        coverageDeterminable: true,
      });
    });

    it('merges overlapping and replayed intervals and clips to Video duration', () => {
      const coverage = computeWatchCoverage([
        {
          durationSeconds: 100,
          segments: [
            { startMs: 0, endMs: 30_000 },
            { startMs: 0, endMs: 30_000 },
            { startMs: 15_000, endMs: 45_000 },
            { startMs: 95_000, endMs: 100_400 },
          ],
        },
      ]);

      // Unique watched: [0, 45_000] (45s) + [95_000, 100_000] (5s) = 50s / 100s = 50%
      expect(coverage.watchedMs).toBe(50_000);
      expect(coverage.knownDurationMs).toBe(100_000);
      expect(coverage.watchedPercent).toBe(50);
      expect(coverage.watchedPercentBps).toBe(5000);
    });

    it('returns 0% determinable coverage when there are zero Videos in scope', () => {
      expect(computeWatchCoverage([])).toEqual({
        watchedPercent: 0,
        watchedPercentBps: 0,
        watchedMs: 0,
        knownDurationMs: 0,
        videoCount: 0,
        missingDurationVideoCount: 0,
        coverageDeterminable: true,
      });
    });

    it('returns 0% determinable coverage when missing-duration Videos have zero watched segments', () => {
      expect(
        computeWatchCoverage([
          { durationSeconds: 100, segments: [] },
          { durationSeconds: null, segments: [] },
        ]),
      ).toEqual({
        watchedPercent: 0,
        watchedPercentBps: 0,
        watchedMs: 0,
        knownDurationMs: 100_000,
        videoCount: 2,
        missingDurationVideoCount: 1,
        coverageDeterminable: true,
      });
    });

    it('fails closed (indeterminate) when any viewing occurred on a missing-duration Video', () => {
      expect(
        computeWatchCoverage([
          { durationSeconds: null, segments: [{ startMs: 0, endMs: 15_000 }] },
        ]),
      ).toEqual({
        watchedPercent: null,
        watchedPercentBps: null,
        watchedMs: 15_000,
        knownDurationMs: 0,
        videoCount: 1,
        missingDurationVideoCount: 1,
        coverageDeterminable: false,
      });
    });

    it('fails closed (indeterminate) when viewing occurred on a known-duration Video while a sibling lacks duration', () => {
      expect(
        computeWatchCoverage([
          { durationSeconds: 100, segments: [{ startMs: 0, endMs: 10_000 }] },
          { durationSeconds: null, segments: [] },
        ]),
      ).toEqual({
        watchedPercent: null,
        watchedPercentBps: null,
        watchedMs: 10_000,
        knownDurationMs: 100_000,
        videoCount: 2,
        missingDurationVideoCount: 1,
        coverageDeterminable: false,
      });
    });
  });

  describe('isWatchCoverageBelowThreshold', () => {
    it('enforces exact strictly-below threshold boundaries without floating-point drift', () => {
      const justBelow = computeWatchCoverage([
        { durationSeconds: 100, segments: [{ startMs: 0, endMs: 19_999 }] },
      ]);
      const exactAt = computeWatchCoverage([
        { durationSeconds: 100, segments: [{ startMs: 0, endMs: 20_000 }] },
      ]);
      const justAbove = computeWatchCoverage([
        { durationSeconds: 100, segments: [{ startMs: 0, endMs: 20_001 }] },
      ]);

      expect(justBelow.watchedPercent).toBe(19);
      expect(justBelow.watchedPercentBps).toBe(1999);
      expect(isWatchCoverageBelowThreshold(justBelow, 20)).toBe(true);

      expect(exactAt.watchedPercent).toBe(20);
      expect(exactAt.watchedPercentBps).toBe(2000);
      expect(isWatchCoverageBelowThreshold(exactAt, 20)).toBe(false);

      expect(isWatchCoverageBelowThreshold(justAbove, 20)).toBe(false);

      // 1% and 100% boundaries
      const zeroWatched = computeWatchCoverage([
        { durationSeconds: 100, segments: [] },
      ]);
      const fullWatched = computeWatchCoverage([
        { durationSeconds: 100, segments: [{ startMs: 0, endMs: 100_000 }] },
      ]);
      const almostFull = computeWatchCoverage([
        { durationSeconds: 100, segments: [{ startMs: 0, endMs: 99_999 }] },
      ]);
      expect(isWatchCoverageBelowThreshold(zeroWatched, 1)).toBe(true);
      expect(isWatchCoverageBelowThreshold(almostFull, 100)).toBe(true);
      expect(isWatchCoverageBelowThreshold(fullWatched, 100)).toBe(false);
    });
  });

  describe('evaluatePurchaseRefundEligibility', () => {
    const purchasedAt = new Date('2026-12-20T12:00:00.000Z');
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;

    it('approves a completed, unrefunded, unsettled Purchase strictly within 3 days and strictly below watch threshold', () => {
      const watchCoverage = computeWatchCoverage([
        { durationSeconds: 100, segments: [{ startMs: 0, endMs: 19_999 }] },
      ]);
      const result = evaluatePurchaseRefundEligibility({
        purchaseStatus: 'COMPLETED',
        hasContentCode: false,
        earningSettled: false,
        purchasedAt,
        now: new Date(purchasedAt.getTime() + threeDaysMs - 1),
        refundWatchThresholdPercent: 20,
        watchCoverage,
      });

      expect(result.eligible).toBe(true);
      expect(result.reasonCode).toBe('ELIGIBLE');
      expect(result.ineligibilityReasons).toEqual([]);
      expect(result.withinRefundWindow).toBe(true);
      expect(result.refundWindowEndsAt.toISOString()).toBe(
        '2026-12-23T12:00:00.000Z',
      );
    });

    it('closes the Refund window at exactly 3 days (72 hours)', () => {
      const watchCoverage = computeWatchCoverage([]);
      const result = evaluatePurchaseRefundEligibility({
        purchaseStatus: 'COMPLETED',
        hasContentCode: false,
        earningSettled: false,
        purchasedAt,
        now: new Date(purchasedAt.getTime() + threeDaysMs),
        refundWatchThresholdPercent: 20,
        watchCoverage,
      });

      expect(result.eligible).toBe(false);
      expect(result.withinRefundWindow).toBe(false);
      expect(result.reasonCode).toBe('REFUND_WINDOW_EXPIRED');
      expect(result.ineligibilityReasons).toEqual(['REFUND_WINDOW_EXPIRED']);
    });

    it('never authorizes a Refund when the watch threshold is unconfigured (null)', () => {
      const watchCoverage = computeWatchCoverage([
        { durationSeconds: 100, segments: [] },
      ]);
      const result = evaluatePurchaseRefundEligibility({
        purchaseStatus: 'COMPLETED',
        hasContentCode: false,
        earningSettled: false,
        purchasedAt,
        now: new Date(purchasedAt.getTime() + 1000),
        refundWatchThresholdPercent: null,
        watchCoverage,
      });

      expect(result.eligible).toBe(false);
      expect(result.reasonCode).toBe('WATCH_THRESHOLD_NOT_CONFIGURED');
      expect(result.ineligibilityReasons).toEqual([
        'WATCH_THRESHOLD_NOT_CONFIGURED',
      ]);
    });

    it('collects all failing reasons in priority order', () => {
      const watchCoverage = computeWatchCoverage([
        { durationSeconds: 100, segments: [{ startMs: 0, endMs: 50_000 }] },
      ]);
      const result = evaluatePurchaseRefundEligibility({
        purchaseStatus: 'REFUNDED',
        hasContentCode: true,
        earningSettled: true,
        purchasedAt,
        now: new Date(purchasedAt.getTime() + threeDaysMs + 1000),
        refundWatchThresholdPercent: 20,
        watchCoverage,
      });

      expect(result.eligible).toBe(false);
      expect(result.reasonCode).toBe('ALREADY_REFUNDED');
      expect(result.ineligibilityReasons).toEqual([
        'ALREADY_REFUNDED',
        'CONTENT_CODE_REDEMPTION',
        'EARNING_ALREADY_SETTLED',
        'REFUND_WINDOW_EXPIRED',
        'WATCH_THRESHOLD_REACHED',
      ]);
    });

    it('reports MISSING_VIDEO_DURATION when duration is missing after viewing', () => {
      const watchCoverage = computeWatchCoverage([
        { durationSeconds: null, segments: [{ startMs: 0, endMs: 5_000 }] },
      ]);
      const result = evaluatePurchaseRefundEligibility({
        purchaseStatus: 'COMPLETED',
        hasContentCode: false,
        earningSettled: false,
        purchasedAt,
        now: new Date(purchasedAt.getTime() + 1000),
        refundWatchThresholdPercent: 20,
        watchCoverage,
      });

      expect(result.eligible).toBe(false);
      expect(result.reasonCode).toBe('MISSING_VIDEO_DURATION');
      expect(result.ineligibilityReasons).toEqual(['MISSING_VIDEO_DURATION']);
    });
  });
});
