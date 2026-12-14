'use client';

import {
  VIDEO_ALLOWED_MIME_TYPES,
  type CourseLectureItem,
  type TeacherVideoPlaybackResponse,
} from '@ma3afer/shared';
import { Play, RefreshCw, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { LectureItemRetryInput } from './LectureItemRetryInput';
import { LectureItemOrderControls } from './LectureItemOrderControls';
import { LectureVideoPreviewPanel } from './LectureVideoPreviewPanel';
import {
  VIDEO_STATUS_BADGE_VARIANT,
  formatVideoDuration,
  type VideoOutlineCopy,
} from './lecture-video-helpers';

interface LectureVideoItemRowProps {
  item: CourseLectureItem;
  itemIndex: number;
  totalItems: number;
  isDraft: boolean;
  busy: boolean;
  reordering: boolean;
  uploadProgress: number | undefined;
  retrying: boolean;
  syncing: boolean;
  loadingPlayback: boolean;
  activePreview: TeacherVideoPlaybackResponse | null;
  copy: VideoOutlineCopy;
  onMove: (direction: 'up' | 'down') => void;
  onSyncStatus: (itemId: string) => void;
  onRetryFileSelected: (itemId: string, file: File) => void;
  onPreviewPlayback: (itemId: string) => void;
  onClosePreview: () => void;
}

export function LectureVideoItemRow({
  item,
  itemIndex,
  totalItems,
  isDraft,
  busy,
  reordering,
  uploadProgress,
  retrying,
  syncing,
  loadingPlayback,
  activePreview,
  copy,
  onMove,
  onSyncStatus,
  onRetryFileSelected,
  onPreviewPlayback,
  onClosePreview,
}: LectureVideoItemRowProps): React.JSX.Element {
  const video = item.video;
  const isActivelyUploading = uploadProgress !== undefined;
  const canRetry =
    isDraft &&
    video !== null &&
    (video.status === 'FAILED' ||
      (video.status === 'UPLOADING' && !isActivelyUploading));
  const canRefresh =
    video !== null &&
    (video.status === 'PROCESSING' ||
      (video.status === 'UPLOADING' && !isActivelyUploading));
  const canPreview =
    video !== null && video.status === 'READY' && video.drmReady;
  const retryInputId = `retry-video-${item.id}`;

  return (
    <li
      data-lecture-item-id={item.id}
      className="rounded-xl border border-line bg-canvas p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            dir="ltr"
            className="tabular-nums font-mono text-xs font-bold text-muted"
          >
            {item.sortOrder}.
          </span>
          <bdi className="min-w-0 wrap-anywhere text-sm font-extrabold text-ink">
            {item.title}
          </bdi>
          {video ? (
            <Badge variant={VIDEO_STATUS_BADGE_VARIANT[video.status]}>
              {copy.statuses[video.status]}
            </Badge>
          ) : null}
          {video?.status === 'READY' && video.drmReady ? (
            <Badge variant="default">
              <ShieldCheck
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{copy.drmReadyBadge}</span>
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDraft && totalItems > 1 ? (
            <LectureItemOrderControls
              title={item.title}
              itemIndex={itemIndex}
              totalItems={totalItems}
              disabled={busy || reordering}
              moveUpLabel={copy.moveItemUpLabel}
              moveDownLabel={copy.moveItemDownLabel}
              onMoveUp={() => onMove('up')}
              onMoveDown={() => onMove('down')}
            />
          ) : null}

          {canRefresh ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={syncing}
              aria-label={`${copy.refreshStatusCta}: ${item.title}`}
              onClick={() => onSyncStatus(item.id)}
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {syncing ? copy.refreshingStatusLabel : copy.refreshStatusCta}
              </span>
            </Button>
          ) : null}

          {canRetry && (
            <LectureItemRetryInput
              id={retryInputId}
              accept={VIDEO_ALLOWED_MIME_TYPES.join(',')}
              title={item.title}
              label={retrying ? copy.retryingUploadLabel : copy.retryUploadCta}
              disabled={busy || retrying}
              onSelect={(file) => onRetryFileSelected(item.id, file)}
            />
          )}

          <Button
            type="button"
            size="sm"
            variant={activePreview ? 'outline' : 'default'}
            disabled={!canPreview || loadingPlayback}
            aria-label={`${copy.previewCta}: ${item.title}`}
            onClick={() => onPreviewPlayback(item.id)}
          >
            <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {loadingPlayback
                ? copy.openingPreviewLabel
                : activePreview
                  ? copy.closePreviewCta
                  : copy.previewCta}
            </span>
          </Button>
        </div>
      </div>

      {video ? (
        <div className="mt-2 space-y-1.5 text-xs font-medium text-muted">
          <div className="flex flex-wrap items-center gap-3">
            {video.fileName ? (
              <span>
                {copy.fileNameLabel}:{' '}
                <bdi className="wrap-anywhere font-mono">{video.fileName}</bdi>
              </span>
            ) : null}
            {video.durationSeconds !== null ? (
              <span>
                {copy.durationLabel}:{' '}
                <bdi dir="ltr" className="tabular-nums font-mono">
                  {formatVideoDuration(video.durationSeconds)}
                </bdi>
              </span>
            ) : null}
            {isActivelyUploading ? (
              <span role="status" className="font-bold text-ink">
                {copy.uploadProgressLabel}:{' '}
                <bdi dir="ltr" className="tabular-nums font-mono">
                  {uploadProgress}%
                </bdi>
              </span>
            ) : null}
            {video.status === 'PROCESSING' ? (
              <span className="font-bold text-ink">
                {copy.processingProgressLabel}:{' '}
                <bdi dir="ltr" className="tabular-nums font-mono">
                  {video.encodeProgress}%
                </bdi>
              </span>
            ) : null}
          </div>

          {video.status === 'PROCESSING' ? (
            <p className="text-xs font-semibold text-muted">
              {copy.drmWaitingHint}
            </p>
          ) : null}

          {video.status === 'FAILED' && video.failureReason ? (
            <p
              role="alert"
              className="rounded-lg bg-tint px-2.5 py-1.5 text-xs font-bold text-accent"
            >
              {video.failureReason}
            </p>
          ) : null}
        </div>
      ) : null}

      {activePreview ? (
        <LectureVideoPreviewPanel
          title={item.title}
          playback={activePreview}
          copy={copy}
          onClose={onClosePreview}
        />
      ) : null}
    </li>
  );
}
