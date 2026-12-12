'use client';

import { useState } from 'react';
import {
  MAX_NATIONAL_ID_SIZE_BYTES,
  NATIONAL_ID_ALLOWED_MIME_TYPES,
  type NationalIdDocumentSummary,
} from '@ma3afer/shared';
import { ExternalLink, FileLock2, Trash2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { cn } from '@/lib/utils';

interface NationalIdEvidenceSectionProps {
  copy: AppMessages['teacherApply']['form'];
  document: NationalIdDocumentSummary | null;
  downloadUrl: string;
  uploading: boolean;
  deleting: boolean;
  disabled: boolean;
  fieldError?: string;
  onSelectFile: (file: File) => void;
  onConfirmDelete: () => void;
}

function formatBytesToLabel(sizeBytes: number): string {
  if (sizeBytes >= 1024 * 1024) {
    return `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
}

export function NationalIdEvidenceSection({
  copy,
  document,
  downloadUrl,
  uploading,
  deleting,
  disabled,
  fieldError,
  onSelectFile,
  onConfirmDelete,
}: NationalIdEvidenceSectionProps): React.JSX.Element {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    setConfirmingDelete(false);
    onSelectFile(file);
  };

  const formattedUploadTime = document
    ? formatLocalizedTimestamp(document.uploadedAt)
    : null;

  return (
    <section
      aria-labelledby="national-id-evidence-heading"
      className="space-y-4 border-2 border-[var(--color-ink)] bg-[var(--color-canvas-deep)] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[var(--color-ink)] pb-3">
        <div>
          <h3
            id="national-id-evidence-heading"
            className="flex items-center gap-2 text-lg font-black"
          >
            <FileLock2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {'// '}
              {copy.evidenceHeading}
            </span>
          </h3>
          <p className="mt-1 font-body text-sm font-bold leading-relaxed">
            {copy.evidencePrivacyNote}
          </p>
        </div>
        <Badge variant="ink">
          <bdi dir="ltr" className="tabular-telemetry">
            MAX {Math.round(MAX_NATIONAL_ID_SIZE_BYTES / (1024 * 1024))} MB
          </bdi>
        </Badge>
      </div>

      <p className="font-body text-xs font-bold">
        {copy.evidenceAcceptedTypesHint}
      </p>

      {document ? (
        <div className="space-y-3 border-2 border-[var(--color-ink)] bg-[var(--color-canvas)] p-4">
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-extrabold">{copy.fileNameLabel}</dt>
              <dd className="mt-1 font-mono font-bold">
                <bdi dir="ltr">{document.fileName}</bdi>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-extrabold">{copy.fileSizeLabel}</dt>
              <dd className="mt-1 font-mono font-bold tabular-telemetry">
                <bdi dir="ltr">{formatBytesToLabel(document.sizeBytes)}</bdi>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-extrabold">{copy.uploadedAtLabel}</dt>
              <dd className="mt-1 font-body font-bold">
                {formattedUploadTime ?? document.uploadedAt}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-3 border-t-2 border-[var(--color-ink)] pt-3">
            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            >
              <span>{copy.viewDocumentCta}</span>
              <ExternalLink
                className="h-4 w-4 shrink-0 rtl:scale-x-[-1]"
                aria-hidden="true"
              />
            </a>

            {!confirmingDelete ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled || uploading || deleting}
                onClick={() => setConfirmingDelete(true)}
              >
                <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{copy.deleteDocumentCta}</span>
              </Button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 border-2 border-[var(--color-ink)] bg-[var(--color-flare-action)] px-3 py-1.5 text-[var(--color-ink)]">
                <span className="text-xs font-extrabold">
                  {copy.confirmDeleteDocumentLabel}
                </span>
                <Button
                  type="button"
                  variant="inverted"
                  size="sm"
                  disabled={deleting}
                  onClick={() => {
                    setConfirmingDelete(false);
                    onConfirmDelete();
                  }}
                >
                  {deleting
                    ? copy.deletingDocumentLabel
                    : copy.confirmDeleteDocumentAction}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={deleting}
                  onClick={() => setConfirmingDelete(false)}
                >
                  {copy.cancelDeleteDocumentAction}
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor="teacher-national-id-upload"
          className={cn(
            buttonVariants({
              variant: document ? 'outline' : 'default',
              size: 'default',
            }),
            disabled || uploading || deleting
              ? 'pointer-events-none opacity-50'
              : 'cursor-pointer',
          )}
        >
          <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {uploading
              ? copy.uploadingLabel
              : document
                ? copy.replaceDocumentLabel
                : copy.uploadDocumentLabel}
          </span>
        </label>
        <input
          id="teacher-national-id-upload"
          type="file"
          accept={NATIONAL_ID_ALLOWED_MIME_TYPES.join(',')}
          disabled={disabled || uploading || deleting}
          onChange={handleFileChange}
          className="sr-only"
        />
      </div>

      {fieldError ? (
        <p className="border border-[var(--color-ink)] bg-[var(--color-flare-slab)] px-2.5 py-1 text-xs font-bold text-[var(--color-cyan-display)]">
          {fieldError}
        </p>
      ) : null}
    </section>
  );
}
