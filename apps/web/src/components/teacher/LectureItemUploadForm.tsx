'use client';

import { useRef, useState, type FormEvent } from 'react';
import {
  lectureItemTitleSchema,
  VIDEO_ALLOWED_MIME_TYPES,
} from '@ma3afer/shared';
import { FileText, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AttachmentOutlineCopy } from './lecture-attachment-helpers';
import {
  deriveTitleFromFileName,
  generateClientUploadId,
  type VideoOutlineCopy,
} from './lecture-video-helpers';

interface LectureItemUploadFormProps<Mime extends string> {
  lectureId: string;
  disabled: boolean;
  copy: VideoOutlineCopy | AttachmentOutlineCopy;
  validateFile: (
    file: File,
  ) => { ok: true; mimeType: Mime } | { ok: false; error: string };
  onResetFeedback: () => void;
  onCreate: (input: {
    title: string;
    file: File;
    mimeType: Mime;
    clientUploadId: string;
  }) => Promise<string | null>;
}

export function LectureItemUploadForm<Mime extends string>({
  lectureId,
  disabled,
  copy,
  validateFile,
  onResetFeedback,
  onCreate,
}: LectureItemUploadFormProps<Mime>): React.JSX.Element {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [creatingUpload, setCreatingUpload] = useState(false);
  const [error, setError] = useState<{
    field: 'file' | 'title' | 'form';
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pending = useRef<{
    file: File;
    title: string;
    clientUploadId: string;
  } | null>(null);
  const pdf = 'addAttachmentHeading' in copy;
  const prefix = pdf ? 'pdf' : 'video';
  const titleInputId = `${prefix}-title-${lectureId}`;
  const fileInputId = `${prefix}-file-${lectureId}`;
  const errorId = `${prefix}-error-${lectureId}`;
  const isDisabled = disabled || creatingUpload;
  const alert = error && (
    <p id={errorId} role="alert" className="mt-1 text-xs font-bold text-accent">
      {error.message}
    </p>
  );

  function clearFeedback() {
    setError(null);
    onResetFeedback();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isDisabled) return;
    clearFeedback();
    const parsed = lectureItemTitleSchema.safeParse(title);
    if (!parsed.success) {
      setError({ field: 'title', message: copy.errors.titleRequired });
      return;
    }
    if (!file) {
      setError({ field: 'file', message: copy.errors.fileRequired });
      return;
    }
    const check = validateFile(file);
    if (!check.ok) {
      setError({ field: 'file', message: check.error });
      return;
    }
    // Only retry the same selection. Distinct files can share a name and size.
    if (
      pending.current?.file !== file ||
      pending.current.title !== parsed.data
    ) {
      pending.current = {
        title: parsed.data,
        file,
        clientUploadId: generateClientUploadId(),
      };
    }
    setCreatingUpload(true);
    try {
      const message = await onCreate({
        ...pending.current,
        mimeType: check.mimeType,
      });
      if (message) {
        setError({ field: 'form', message });
        return;
      }
      pending.current = null;
      setTitle('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } finally {
      setCreatingUpload(false);
    }
  }

  return (
    <form
      noValidate
      aria-busy={creatingUpload}
      onSubmit={onSubmit}
      className="space-y-3 rounded-xl border border-line bg-canvas p-3"
    >
      <h5 className="text-xs font-extrabold text-ink">
        {pdf ? (
          <>
            <FileText className="inline size-3.5 me-1" aria-hidden="true" />
            {copy.addAttachmentHeading}
          </>
        ) : (
          copy.addVideoHeading
        )}
      </h5>
      <p className="text-xs font-medium text-muted">{copy.acceptedTypesHint}</p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={titleInputId}
            className="mb-1 block text-xs font-semibold text-muted"
          >
            {copy.titleLabel}
          </label>
          <input
            id={titleInputId}
            type="text"
            value={title}
            disabled={isDisabled}
            placeholder={copy.titlePlaceholder}
            aria-invalid={error?.field === 'title'}
            aria-describedby={error?.field === 'title' ? errorId : undefined}
            onChange={(e) => {
              setTitle(e.target.value);
              clearFeedback();
            }}
            className="studio-field text-sm disabled:opacity-60"
          />
          {error?.field === 'title' && alert}
        </div>

        <div>
          <label
            htmlFor={fileInputId}
            className="mb-1 block text-xs font-semibold text-muted"
          >
            {copy.fileLabel}
          </label>
          <input
            ref={fileInputRef}
            id={fileInputId}
            type="file"
            accept={
              pdf ? 'application/pdf,.pdf' : VIDEO_ALLOWED_MIME_TYPES.join(',')
            }
            disabled={isDisabled}
            aria-invalid={error?.field === 'file'}
            aria-describedby={error?.field === 'file' ? errorId : undefined}
            onChange={(e) => {
              const selected = e.target.files?.[0] ?? null;
              setFile(selected);
              pending.current = null;
              if (selected && !title.trim())
                setTitle(deriveTitleFromFileName(selected.name));
              clearFeedback();
            }}
            className="studio-field text-sm file:me-3 file:rounded-lg file:border-0 file:bg-subtle file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-ink disabled:opacity-60"
          />
          {error?.field === 'file' && alert}
        </div>
      </div>

      {error?.field === 'form' && alert}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={isDisabled}>
          <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{creatingUpload ? copy.uploadingCta : copy.uploadCta}</span>
        </Button>
        <span className="sr-only" role="status">
          {creatingUpload ? copy.uploadingCta : ''}
        </span>
      </div>
    </form>
  );
}
