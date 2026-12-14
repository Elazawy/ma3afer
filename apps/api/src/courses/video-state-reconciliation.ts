import { DEFAULT_VIDEO_FAILURE_REASON_AR } from '@ma3afer/shared';
import type { BunnyStreamVideoSnapshot } from '../bunny-stream/bunny-stream.client';
import type { VideoStatus } from '../generated/prisma/client';

export interface ReconcilableVideoState {
  readonly status: VideoStatus;
  readonly drmReady: boolean;
  readonly encodeProgress: number;
  readonly durationSeconds: number | null;
  readonly failureReason: string | null;
  readonly uploadedAt: Date | null;
  readonly readyAt: Date | null;
}

export type VideoStateReconciliationResult =
  | { readonly changed: false }
  | {
      readonly changed: true;
      readonly patch: {
        readonly status: VideoStatus;
        readonly drmReady: boolean;
        readonly encodeProgress: number;
        readonly durationSeconds: number | null;
        readonly failureReason: string | null;
        readonly uploadedAt: Date | null;
        readonly readyAt: Date | null;
      };
    };

function hasPatchDiff(
  current: ReconcilableVideoState,
  next: Omit<ReconcilableVideoState, never>,
): boolean {
  return (
    current.status !== next.status ||
    current.drmReady !== next.drmReady ||
    current.encodeProgress !== next.encodeProgress ||
    current.durationSeconds !== next.durationSeconds ||
    current.failureReason !== next.failureReason ||
    current.uploadedAt?.getTime() !== next.uploadedAt?.getTime() ||
    current.readyAt?.getTime() !== next.readyAt?.getTime()
  );
}

/**
 * Computes a monotonic Video state transition from a provider snapshot.
 * `READY` and `FAILED` are terminal for a given Bunny video GUID (recovery
 * happens on retry with a fresh Bunny video GUID). `READY` requires both
 * `transcodingComplete` and `drmReady`.
 */
export function reconcileVideoState(
  current: ReconcilableVideoState,
  providerUpdate: BunnyStreamVideoSnapshot,
  now: Date,
): VideoStateReconciliationResult {
  if (current.status === 'READY' || current.status === 'FAILED') {
    return { changed: false };
  }

  if (providerUpdate.phase === 'FAILED') {
    const patch = {
      status: 'FAILED' as const,
      drmReady: false,
      encodeProgress: Math.max(
        current.encodeProgress,
        providerUpdate.encodeProgress,
      ),
      durationSeconds: current.durationSeconds,
      failureReason:
        providerUpdate.failureReason ?? DEFAULT_VIDEO_FAILURE_REASON_AR,
      uploadedAt: current.uploadedAt,
      readyAt: null,
    };
    return hasPatchDiff(current, patch)
      ? { changed: true, patch }
      : { changed: false };
  }

  if (providerUpdate.phase === 'UPLOADING') {
    return { changed: false };
  }

  const readyNow =
    providerUpdate.phase === 'FINISHED' &&
    providerUpdate.transcodingComplete &&
    providerUpdate.drmReady;

  const patch = {
    status: (readyNow ? 'READY' : 'PROCESSING') as VideoStatus,
    drmReady: readyNow,
    encodeProgress: readyNow
      ? 100
      : Math.max(current.encodeProgress, providerUpdate.encodeProgress),
    durationSeconds: providerUpdate.durationSeconds ?? current.durationSeconds,
    failureReason: null,
    uploadedAt: current.uploadedAt ?? now,
    readyAt: readyNow ? (current.readyAt ?? now) : null,
  };

  return hasPatchDiff(current, patch)
    ? { changed: true, patch }
    : { changed: false };
}

/**
 * Merges a Bunny Stream webhook `Status` event (`0=Queued, 1=Processing,
 * 2=Encoding, 3=Finished, 4=ResolutionFinished, 5=Failed,
 * 6=PresignedUploadStarted, 7=PresignedUploadFinished,
 * 8=PresignedUploadFailed, 9/10=Captions/Title`) with a fresh REST snapshot.
 * Returns `null` for non-lifecycle metadata events (9, 10) or unrecognized codes.
 */
export function mergeWebhookAndSnapshot(
  webhookStatus: number,
  snapshot: BunnyStreamVideoSnapshot | null,
  libraryId: string,
  videoId: string,
): BunnyStreamVideoSnapshot | null {
  if (webhookStatus === 5 || webhookStatus === 8) {
    return {
      libraryId,
      videoId,
      phase: 'FAILED',
      transcodingComplete: false,
      drmReady: false,
      encodeProgress: snapshot?.encodeProgress ?? 0,
      durationSeconds: snapshot?.durationSeconds ?? null,
      failureReason: snapshot?.failureReason ?? DEFAULT_VIDEO_FAILURE_REASON_AR,
    };
  }

  if (webhookStatus === 9 || webhookStatus === 10) {
    return null;
  }

  if (webhookStatus === 3) {
    if (!snapshot) {
      return {
        libraryId,
        videoId,
        phase: 'PROCESSING',
        transcodingComplete: false,
        drmReady: false,
        encodeProgress: 100,
        durationSeconds: null,
        failureReason: null,
      };
    }
    return snapshot;
  }

  if (webhookStatus === 4) {
    if (
      snapshot?.phase === 'FINISHED' &&
      snapshot.transcodingComplete &&
      snapshot.drmReady
    ) {
      return snapshot;
    }
    return {
      libraryId,
      videoId,
      phase: 'PROCESSING',
      transcodingComplete: false,
      drmReady: false,
      encodeProgress: snapshot?.encodeProgress ?? 0,
      durationSeconds: snapshot?.durationSeconds ?? null,
      failureReason: null,
    };
  }

  if (
    webhookStatus === 0 ||
    webhookStatus === 1 ||
    webhookStatus === 2 ||
    webhookStatus === 7
  ) {
    if (snapshot && snapshot.phase !== 'UPLOADING') {
      return snapshot;
    }
    return {
      libraryId,
      videoId,
      phase: 'PROCESSING',
      transcodingComplete: false,
      drmReady: false,
      encodeProgress: snapshot?.encodeProgress ?? 0,
      durationSeconds: snapshot?.durationSeconds ?? null,
      failureReason: null,
    };
  }

  if (webhookStatus === 6) {
    if (snapshot) {
      return snapshot;
    }
    return {
      libraryId,
      videoId,
      phase: 'UPLOADING',
      transcodingComplete: false,
      drmReady: false,
      encodeProgress: 0,
      durationSeconds: null,
      failureReason: null,
    };
  }

  return null;
}
