import { BadRequestException } from '@nestjs/common';
import type { WatchedSegments } from '@ma3afer/shared';
import type { Prisma } from '../generated/prisma/client';

export const PLAYBACK_LEASE_MS = 30_000;

type Progress = {
  durationSeconds: number | null;
  progress: { segments: Prisma.JsonValue }[];
};

// Only this module writes the sorted, disjoint intervals in video_progress.
function saved(video: Progress) {
  const intervals = (video.progress[0]?.segments ?? []) as WatchedSegments;
  return clip(intervals, video.durationSeconds);
}

function clip(intervals: WatchedSegments, seconds: number | null) {
  if (!seconds) return intervals;
  const limit = seconds * 1000;
  return intervals
    .filter((segment) => segment.startMs < limit)
    .map(({ startMs, endMs }) => ({ startMs, endMs: Math.min(endMs, limit) }));
}

function duration(segments: WatchedSegments) {
  return segments.reduce((sum, { startMs, endMs }) => sum + endMs - startMs, 0);
}

function percent(segments: WatchedSegments, seconds: number | null) {
  return seconds
    ? Math.min(100, Math.floor((duration(segments) * 100) / (seconds * 1000)))
    : 0;
}

export function watchedPercent(video: Progress) {
  return percent(saved(video), video.durationSeconds);
}

export function recordViewing(
  video: Progress,
  reported: WatchedSegments,
  creditFrom: Date,
  now: number,
) {
  const before = saved(video);
  const previousMs = duration(before);
  // Bunny metadata is rounded to seconds. Save intervals while the duration
  // is missing but only calculate percentages against a known duration.
  const limit = video.durationSeconds
    ? video.durationSeconds * 1000 + 500
    : Infinity;
  if (reported.some((segment) => segment.endMs > limit))
    throw new BadRequestException('المقطع خارج مدة الفيديو.');

  const segments: WatchedSegments = [];
  for (const segment of [
    ...before,
    ...clip(reported, video.durationSeconds),
  ].sort((a, b) => a.startMs - b.startMs)) {
    const last = segments.at(-1);
    if (last && segment.startMs <= last.endMs)
      last.endMs = Math.max(last.endMs, segment.endMs);
    else segments.push({ ...segment });
  }
  // Charge only new coverage, at up to 2x speed. Never bank more than one lease.
  const addedMs = duration(segments) - previousMs;
  const next =
    Math.max(creditFrom.getTime(), now - PLAYBACK_LEASE_MS) +
    Math.ceil(addedMs / 2);
  if (next > now) throw new BadRequestException('مدة المشاهدة غير صالحة.');
  return {
    segments,
    changed: addedMs > 0,
    creditFrom: new Date(next),
    watchedPercent: percent(segments, video.durationSeconds),
  };
}
