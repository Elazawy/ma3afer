import {
  REFUND_WINDOW_MS,
  type PurchaseStatus,
  type RefundEligibilityReason,
  type RefundIneligibilityReason,
} from '@ma3afer/shared';

export interface WatchedInterval {
  readonly startMs: number;
  readonly endMs: number;
}

export interface VideoCoverageInput {
  readonly durationSeconds: number | null;
  readonly segments: unknown;
}

export interface ComputedWatchCoverage {
  readonly watchedPercent: number | null;
  readonly watchedPercentBps: number | null;
  readonly watchedMs: number;
  readonly knownDurationMs: number;
  readonly videoCount: number;
  readonly missingDurationVideoCount: number;
  readonly coverageDeterminable: boolean;
}

export interface EvaluateRefundEligibilityInput {
  readonly purchaseStatus: PurchaseStatus;
  readonly hasContentCode: boolean;
  readonly earningSettled: boolean;
  readonly purchasedAt: Date;
  readonly now: Date;
  readonly refundWatchThresholdPercent: number | null;
  readonly watchCoverage: ComputedWatchCoverage;
}

export interface RefundEligibilityDecision {
  readonly eligible: boolean;
  readonly reasonCode: RefundEligibilityReason;
  readonly ineligibilityReasons: RefundIneligibilityReason[];
  readonly refundWindowEndsAt: Date;
  readonly withinRefundWindow: boolean;
}

function normalizeSegments(raw: unknown): WatchedInterval[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const valid: WatchedInterval[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as { startMs?: unknown; endMs?: unknown };
    if (
      typeof candidate.startMs !== 'number' ||
      typeof candidate.endMs !== 'number' ||
      !Number.isFinite(candidate.startMs) ||
      !Number.isFinite(candidate.endMs)
    ) {
      continue;
    }
    const startMs = Math.max(0, candidate.startMs);
    const endMs = candidate.endMs;
    if (endMs > startMs) {
      valid.push({ startMs, endMs });
    }
  }
  return valid;
}

function mergeIntervals(
  intervals: readonly WatchedInterval[],
): WatchedInterval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.startMs - b.startMs);
  const merged: { startMs: number; endMs: number }[] = [];
  for (const segment of sorted) {
    const last = merged.at(-1);
    if (last && segment.startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, segment.endMs);
    } else {
      merged.push({ startMs: segment.startMs, endMs: segment.endMs });
    }
  }
  return merged;
}

function clipIntervals(
  intervals: readonly WatchedInterval[],
  durationSeconds: number | null,
): WatchedInterval[] {
  if (durationSeconds === null || durationSeconds <= 0) {
    return [...intervals];
  }
  const limitMs = durationSeconds * 1000;
  const clipped: WatchedInterval[] = [];
  for (const { startMs, endMs } of intervals) {
    if (startMs >= limitMs) continue;
    const clampedEnd = Math.min(endMs, limitMs);
    if (clampedEnd > startMs) {
      clipped.push({ startMs, endMs: clampedEnd });
    }
  }
  return clipped;
}

function totalIntervalMs(intervals: readonly WatchedInterval[]): number {
  return intervals.reduce(
    (sum, { startMs, endMs }) => sum + (endMs - startMs),
    0,
  );
}

export function hasWatchedSegments(raw: unknown): boolean {
  return normalizeSegments(raw).length > 0;
}

export function computeWatchCoverage(
  videos: readonly VideoCoverageInput[],
): ComputedWatchCoverage {
  let watchedMs = 0;
  let knownDurationMs = 0;
  let missingDurationVideoCount = 0;

  for (const video of videos) {
    const hasPositiveDuration =
      video.durationSeconds !== null && video.durationSeconds > 0;
    const normalized = normalizeSegments(video.segments);
    const merged = mergeIntervals(
      clipIntervals(
        normalized,
        hasPositiveDuration ? video.durationSeconds : null,
      ),
    );
    watchedMs += totalIntervalMs(merged);

    if (hasPositiveDuration) {
      knownDurationMs += video.durationSeconds * 1000;
    } else {
      missingDurationVideoCount += 1;
    }
  }

  const coverageDeterminable = !(
    missingDurationVideoCount > 0 && watchedMs > 0
  );
  if (!coverageDeterminable) {
    return {
      watchedPercent: null,
      watchedPercentBps: null,
      watchedMs,
      knownDurationMs,
      videoCount: videos.length,
      missingDurationVideoCount,
      coverageDeterminable: false,
    };
  }

  if (knownDurationMs === 0) {
    return {
      watchedPercent: 0,
      watchedPercentBps: 0,
      watchedMs,
      knownDurationMs: 0,
      videoCount: videos.length,
      missingDurationVideoCount,
      coverageDeterminable: true,
    };
  }

  const watchedBig = BigInt(watchedMs);
  const durationBig = BigInt(knownDurationMs);
  const watchedPercent = Math.min(
    100,
    Number((watchedBig * 100n) / durationBig),
  );
  const watchedPercentBps = Math.min(
    10_000,
    Number((watchedBig * 10_000n) / durationBig),
  );

  return {
    watchedPercent,
    watchedPercentBps,
    watchedMs,
    knownDurationMs,
    videoCount: videos.length,
    missingDurationVideoCount,
    coverageDeterminable: true,
  };
}

export function isWatchCoverageBelowThreshold(
  coverage: ComputedWatchCoverage,
  thresholdPercent: number,
): boolean {
  if (!coverage.coverageDeterminable) {
    return false;
  }
  if (coverage.knownDurationMs === 0) {
    return true;
  }
  return (
    BigInt(coverage.watchedMs) * 100n <
    BigInt(thresholdPercent) * BigInt(coverage.knownDurationMs)
  );
}

export function evaluatePurchaseRefundEligibility(
  input: EvaluateRefundEligibilityInput,
): RefundEligibilityDecision {
  const refundWindowEndsAt = new Date(
    input.purchasedAt.getTime() + REFUND_WINDOW_MS,
  );
  const withinRefundWindow = input.now.getTime() < refundWindowEndsAt.getTime();
  const ineligibilityReasons: RefundIneligibilityReason[] = [];

  if (input.purchaseStatus === 'REFUNDED') {
    ineligibilityReasons.push('ALREADY_REFUNDED');
  }
  if (input.hasContentCode) {
    ineligibilityReasons.push('CONTENT_CODE_REDEMPTION');
  }
  if (input.earningSettled) {
    ineligibilityReasons.push('EARNING_ALREADY_SETTLED');
  }
  if (!withinRefundWindow) {
    ineligibilityReasons.push('REFUND_WINDOW_EXPIRED');
  }
  if (input.refundWatchThresholdPercent === null) {
    ineligibilityReasons.push('WATCH_THRESHOLD_NOT_CONFIGURED');
  }
  if (!input.watchCoverage.coverageDeterminable) {
    ineligibilityReasons.push('MISSING_VIDEO_DURATION');
  } else if (
    input.refundWatchThresholdPercent !== null &&
    !isWatchCoverageBelowThreshold(
      input.watchCoverage,
      input.refundWatchThresholdPercent,
    )
  ) {
    ineligibilityReasons.push('WATCH_THRESHOLD_REACHED');
  }

  const eligible = ineligibilityReasons.length === 0;
  return {
    eligible,
    reasonCode: ineligibilityReasons[0] ?? 'ELIGIBLE',
    ineligibilityReasons,
    refundWindowEndsAt,
    withinRefundWindow,
  };
}
