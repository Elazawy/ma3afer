'use client';

import type {
  CourseLectureItem,
  TeacherAttachmentAccessResponse,
} from '@ma3afer/shared';
import { ExternalLink, FileText, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { LectureItemRetryInput } from './LectureItemRetryInput';
import { LectureItemOrderControls } from './LectureItemOrderControls';
import {
  ATTACHMENT_STATUS_BADGE_VARIANT,
  formatAttachmentFileSize,
  type AttachmentOutlineCopy,
} from './lecture-attachment-helpers';
import type { LectureItemOrderCopy } from './LectureItemOrderControls';

interface LectureAttachmentItemRowProps {
  item: CourseLectureItem;
  itemIndex: number;
  totalItems: number;
  isDraft: boolean;
  busy: boolean;
  reordering: boolean;
  uploadProgress: number | undefined;
  retrying: boolean;
  opening: boolean;
  error: string | null;
  activeAccess: TeacherAttachmentAccessResponse | null;
  videoCopy: LectureItemOrderCopy;
  copy: AttachmentOutlineCopy;
  onMove: (direction: 'up' | 'down') => void;
  onRetryFileSelected: (itemId: string, file: File) => void;
  onOpenAttachment: (itemId: string) => void;
  onCloseAccessLink: () => void;
}

export function LectureAttachmentItemRow({
  item,
  itemIndex,
  totalItems,
  isDraft,
  busy,
  reordering,
  uploadProgress,
  retrying,
  opening,
  error,
  activeAccess,
  videoCopy,
  copy,
  onMove,
  onRetryFileSelected,
  onOpenAttachment,
  onCloseAccessLink,
}: LectureAttachmentItemRowProps): React.JSX.Element {
  const attachment = item.attachment;
  const isActivelyUploading = uploadProgress !== undefined;
  const canRetry =
    isDraft &&
    attachment !== null &&
    (attachment.status === 'FAILED' ||
      (attachment.status === 'UPLOADING' && !isActivelyUploading));
  const failureMessages = {
    ATTACHMENT_UPLOAD_FAILED: copy.errors.directUploadFailed,
    ATTACHMENT_INVALID_UPLOADED_FILE: copy.errors.invalidUploadedFile,
    ATTACHMENT_FILE_TOO_LARGE: copy.errors.fileTooLarge,
  };
  const errorMessage =
    error ??
    (attachment?.status === 'FAILED' && attachment.failureCode
      ? failureMessages[attachment.failureCode]
      : null);
  const canOpen = attachment !== null && attachment.status === 'READY';
  const retryInputId = `retry-attachment-${item.id}`;

  return (
    <li
      data-lecture-item-id={item.id}
      className="rounded-xl border border-line bg-canvas p-3"
    >
      <span role="status" className="sr-only">
        {opening ? copy.openingLabel : retrying ? copy.retryingUploadLabel : ''}
      </span>
      <div
        aria-busy={opening || retrying || isActivelyUploading}
        className="flex flex-wrap items-center justify-between gap-2.5"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            dir="ltr"
            className="tabular-nums font-mono text-xs font-bold text-muted"
          >
            {item.sortOrder}.
          </span>
          <FileText
            className="h-4 w-4 shrink-0 text-muted"
            aria-hidden="true"
          />
          <bdi className="min-w-0 wrap-anywhere text-sm font-extrabold text-ink">
            {item.title}
          </bdi>
          <Badge variant="ink">{copy.typeBadge}</Badge>
          {attachment ? (
            <Badge variant={ATTACHMENT_STATUS_BADGE_VARIANT[attachment.status]}>
              {copy.statuses[attachment.status]}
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
              moveUpLabel={videoCopy.moveItemUpLabel}
              moveDownLabel={videoCopy.moveItemDownLabel}
              onMoveUp={() => onMove('up')}
              onMoveDown={() => onMove('down')}
            />
          ) : null}

          {canRetry && (
            <LectureItemRetryInput
              id={retryInputId}
              accept="application/pdf,.pdf"
              title={item.title}
              label={retrying ? copy.retryingUploadLabel : copy.retryUploadCta}
              disabled={busy || retrying}
              onSelect={(file) => onRetryFileSelected(item.id, file)}
            />
          )}

          <Button
            type="button"
            size="sm"
            variant={activeAccess ? 'outline' : 'default'}
            disabled={!canOpen || opening}
            aria-label={`${copy.openCta}: ${item.title}`}
            onClick={() => onOpenAttachment(item.id)}
          >
            <ExternalLink
              className="h-3.5 w-3.5 shrink-0 rtl:scale-x-[-1]"
              aria-hidden="true"
            />
            <span>{opening ? copy.openingLabel : copy.openCta}</span>
          </Button>
        </div>
      </div>

      {attachment ? (
        <div className="mt-2 space-y-1.5 text-xs font-medium text-muted">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {copy.fileNameLabel}:{' '}
              <bdi className="wrap-anywhere font-mono">
                {attachment.fileName}
              </bdi>
            </span>
            <span>
              {copy.fileSizeLabel}:{' '}
              <bdi dir="ltr" className="tabular-nums font-mono">
                {formatAttachmentFileSize(attachment.fileSizeBytes, copy)}
              </bdi>
            </span>
            {isActivelyUploading ? (
              <span role="status" className="font-bold text-ink">
                {copy.uploadProgressLabel}:{' '}
                <bdi dir="ltr" className="tabular-nums font-mono">
                  {uploadProgress}%
                </bdi>
              </span>
            ) : null}
          </div>

          {errorMessage ? (
            <p
              role="alert"
              className="rounded-lg bg-tint px-2.5 py-1.5 text-xs font-bold text-accent"
            >
              {errorMessage}
            </p>
          ) : null}
        </div>
      ) : null}

      {activeAccess ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-subtle p-3">
          <div className="min-w-0 space-y-1">
            <a
              href={activeAccess.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1.5 text-xs font-extrabold text-accent underline underline-offset-4"
            >
              <ExternalLink
                className="h-3.5 w-3.5 shrink-0 rtl:scale-x-[-1]"
                aria-hidden="true"
              />
              <span className="min-w-0 wrap-anywhere">
                {copy.openSignedLinkFallbackCta}:{' '}
                <bdi className="wrap-anywhere">{activeAccess.fileName}</bdi>
              </span>
            </a>
            <p className="text-xs font-medium text-muted">
              {copy.signedAccessNotice}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onCloseAccessLink}
          >
            <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.closeAccessLinkCta}</span>
          </Button>
        </div>
      ) : null}
    </li>
  );
}
