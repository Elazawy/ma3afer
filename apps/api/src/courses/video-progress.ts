import { BadRequestException } from '@nestjs/common';
import type { WatchedSegments } from '@ma3afer/shared';
import type { Prisma } from '../generated/prisma/client';

export const PLAYBACK_LEASE_MS = 30_000;
const VIEW_THRESHOLD_PERCENT = 70;

type ViewProgress = {
  pendingSegments: Prisma.JsonValue;
  viewCount: number;
};

type Progress = {
  durationSeconds: number | null;
  progress: (ViewProgress & { segments: Prisma.JsonValue })[];
};

type SavedProgress = {
  durationSeconds: number | null;
  progress: { segments: Prisma.JsonValue }[];
};

// Only this module writes the sorted, disjoint intervals in video_progress.
function saved(video: SavedProgress) {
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

export function watchProgress(video: SavedProgress | null) {
  const segments = video ? saved(video) : [];
  return {
    started: segments.length > 0,
    watchedPercent: percent(segments, video?.durationSeconds ?? null),
  };
}

export function watchedPercent(video: SavedProgress) {
  return watchProgress(video).watchedPercent;
}

function pendingCoverage(
  progress: ViewProgress | undefined,
  seconds: number | null,
) {
  return clip((progress?.pendingSegments ?? []) as WatchedSegments, seconds);
}

function qualifiesForView(segments: WatchedSegments, seconds: number | null) {
  return percent(segments, seconds) >= VIEW_THRESHOLD_PERCENT;
}

// Student playback selects one row, the Teacher report selects all Students.
// Duration may have arrived after the final report, before the next start.
export function consumedViews(video: {
  durationSeconds: number | null;
  progress: ViewProgress[];
}) {
  const { durationSeconds, progress } = video;
  return progress.reduce((total, row) => {
    const pending = pendingCoverage(row, durationSeconds);
    return (
      total + row.viewCount + Number(qualifiesForView(pending, durationSeconds))
    );
  }, 0);
}

export function viewAllowance(viewLimit: number, viewCount: number) {
  return { viewLimit, remainingViews: Math.max(0, viewLimit - viewCount) };
}

function merge(before: WatchedSegments, reported: WatchedSegments) {
  const segments: WatchedSegments = [];
  for (const segment of [...before, ...reported].sort(
    (a, b) => a.startMs - b.startMs,
  )) {
    const last = segments.at(-1);
    if (last && segment.startMs <= last.endMs)
      last.endMs = Math.max(last.endMs, segment.endMs);
    else segments.push({ ...segment });
  }
  return segments;
}

export function recordViewing(
  video: Progress,
  reported: WatchedSegments,
  session: { creditFrom: Date; counted: boolean },
  now: number,
) {
  const before = saved(video);
  // Bunny metadata is rounded to seconds. Save intervals while the duration
  // is missing but only calculate percentages against a known duration.
  const limit = video.durationSeconds
    ? video.durationSeconds * 1000 + 500
    : Infinity;
  if (reported.some((segment) => segment.endMs > limit))
    throw new BadRequestException('المقطع خارج مدة الفيديو.');

  const intervals = clip(reported, video.durationSeconds);
  const segments = merge(before, intervals);
  const addedMs = duration(segments) - duration(before);
  // Unfinished coverage survives a stop or device change. Once counted, the
  // rest of this session contributes only to lifetime Lecture progress.
  const previous = video.progress[0];
  const pending = pendingCoverage(previous, video.durationSeconds);
  const viewing = session.counted ? [] : merge(pending, intervals);
  const countView =
    !session.counted && qualifiesForView(viewing, video.durationSeconds);
  const newViewingMs = duration(viewing) - duration(pending);
  // Replays must earn their own time even at 100% lifetime coverage.
  const next =
    Math.max(session.creditFrom.getTime(), now - PLAYBACK_LEASE_MS) +
    Math.ceil(Math.max(addedMs, newViewingMs) / 2);
  if (next > now) throw new BadRequestException('مدة المشاهدة غير صالحة.');
  return {
    segments,
    pendingSegments: countView ? [] : viewing,
    viewCount: (previous?.viewCount ?? 0) + Number(countView),
    counted: session.counted || countView,
    changed: addedMs > 0 || newViewingMs > 0 || countView,
    creditFrom: new Date(next),
    watchedPercent: percent(segments, video.durationSeconds),
  };
}
