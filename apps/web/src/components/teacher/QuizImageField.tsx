'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { QuizImageAllowedMimeType, QuizImageAsset } from '@ma3afer/shared';
import { Image as ImageIcon, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  validateSelectedQuizImageFile,
  type QuizOutlineCopy,
} from './lecture-quiz-helpers';

export type UploadQuizImageHandler = (
  file: File,
  mimeType: QuizImageAllowedMimeType,
  signal?: AbortSignal,
) => Promise<
  { ok: true; image: QuizImageAsset } | { ok: false; error: string }
>;

interface QuizImageFieldProps {
  inputId: string;
  label: string;
  altText: string;
  image: QuizImageAsset | null;
  disabled: boolean;
  copy: QuizOutlineCopy;
  onUploadImage: UploadQuizImageHandler;
  onImageChange: (image: QuizImageAsset | null) => void;
  onUploadingChange: (fieldKey: string, uploading: boolean) => void;
}

export function QuizImageField({
  inputId,
  label,
  altText,
  image,
  disabled,
  copy,
  onUploadImage,
  onImageChange,
  onUploadingChange,
}: QuizImageFieldProps): React.JSX.Element {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const onUploadingChangeRef = useRef(onUploadingChange);

  useEffect(() => {
    onUploadingChangeRef.current = onUploadingChange;
  }, [onUploadingChange]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      onUploadingChangeRef.current(inputId, false);
    };
  }, [inputId]);

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    if (!selected) {
      return;
    }

    setError(null);
    const check = validateSelectedQuizImageFile(selected, copy);
    if (!check.ok) {
      setError(check.error);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setUploading(true);
    onUploadingChange(inputId, true);

    try {
      const result = await onUploadImage(
        selected,
        check.mimeType,
        controller.signal,
      );
      if (!mountedRef.current || abortControllerRef.current !== controller) {
        return;
      }
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onImageChange(result.image);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      onUploadingChangeRef.current(inputId, false);
      if (mountedRef.current) {
        setUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    }
  };

  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  return (
    <div className="space-y-2 rounded-xl border border-line bg-canvas p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="flex items-center gap-1.5 text-xs font-semibold text-muted"
        >
          <ImageIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </label>
        {image ? (
          <Badge variant="accent">{copy.imageAttachedBadge}</Badge>
        ) : null}
      </div>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled || uploading}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : hintId}
        onChange={(e) => void handleFileSelected(e)}
        className="studio-field text-xs file:me-3 file:rounded-xl file:border-0 file:bg-subtle file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-ink disabled:opacity-60"
      />
      <p id={hintId} className="text-xs font-medium text-muted">
        {copy.imageAcceptedTypesHint}
      </p>

      {uploading ? (
        <p role="status" className="text-xs font-bold text-ink">
          {copy.uploadingImageLabel}
        </p>
      ) : null}

      {image ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-subtle p-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Signed short-lived Bunny CDN URL with natural image proportions */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.url}
              alt={altText}
              className="h-14 w-auto max-w-28 rounded-xl border border-line bg-canvas object-contain"
            />
            <bdi
              dir="ltr"
              className="min-w-0 truncate font-mono text-xs font-semibold text-ink"
            >
              {image.fileName}
            </bdi>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || uploading}
            aria-label={`${copy.removeImageCta}: ${label}`}
            onClick={() => {
              setError(null);
              onImageChange(null);
            }}
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.removeImageCta}</span>
          </Button>
        </div>
      ) : null}

      {error ? (
        <p id={errorId} role="alert" className="text-xs font-bold text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}
