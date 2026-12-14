'use client';

import type { TeacherVideoPlaybackResponse } from '@ma3afer/shared';
import { ShieldCheck, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  formatVideoDuration,
  type VideoOutlineCopy,
} from './lecture-video-helpers';

interface LectureVideoPreviewPanelProps {
  title: string;
  playback: TeacherVideoPlaybackResponse;
  copy: VideoOutlineCopy;
  onClose: () => void;
}

export function LectureVideoPreviewPanel({
  title,
  playback,
  copy,
  onClose,
}: LectureVideoPreviewPanelProps): React.JSX.Element {
  return (
    <section
      aria-label={`${copy.previewHeading}: ${title}`}
      className="mt-3 space-y-3 rounded-xl border border-line bg-canvas p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-sm font-extrabold text-ink">{title}</span>
          {playback.drmEnabled ? (
            <Badge variant="accent">
              <ShieldCheck
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{copy.drmReadyBadge}</span>
            </Badge>
          ) : null}
          {playback.durationSeconds !== null ? (
            <span className="text-xs font-semibold text-muted">
              {copy.durationLabel}:{' '}
              <bdi dir="ltr" className="tabular-nums font-mono">
                {formatVideoDuration(playback.durationSeconds)}
              </bdi>
            </span>
          ) : null}
        </div>

        <Button type="button" size="sm" variant="outline" onClick={onClose}>
          <X className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.closePreviewCta}</span>
        </Button>
      </div>

      <div className="aspect-video w-full overflow-hidden rounded-xl border border-line bg-contrast">
        <iframe
          src={playback.embedUrl}
          title={title}
          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="origin"
          className="h-full w-full border-0"
        />
      </div>

      <p className="text-xs font-medium text-muted">{copy.previewDrmNotice}</p>
    </section>
  );
}
