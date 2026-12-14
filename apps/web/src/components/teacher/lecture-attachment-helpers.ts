import {
  ATTACHMENT_ALLOWED_MIME_TYPES,
  COURSE_ERROR_CODES,
  LECTURE_ATTACHMENT_ERROR_CODES,
  LECTURE_ITEM_ERROR_CODES,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
  type AttachmentAllowedMimeType,
  type AttachmentStatus,
} from '@ma3afer/shared';
import type { CourseOutlineCopy } from './course-outline-helpers';

export type AttachmentOutlineCopy = CourseOutlineCopy['attachments'];

export const ATTACHMENT_STATUS_BADGE_VARIANT: Record<
  AttachmentStatus,
  'default' | 'accent' | 'ink' | 'alert'
> = {
  UPLOADING: 'default',
  READY: 'accent',
  FAILED: 'alert',
};

const ALLOWED_ATTACHMENT_MIME_SET = new Set<string>(
  ATTACHMENT_ALLOWED_MIME_TYPES,
);

/**
 * Resolves `application/pdf` from `file.type` or, when browsers omit `file.type`,
 * from a `.pdf` filename extension.
 */
export function resolveSelectedPdfMimeType(
  file: Pick<File, 'name' | 'type'>,
): AttachmentAllowedMimeType | null {
  const rawType = file.type.trim().toLowerCase();
  if (rawType.length > 0) {
    return ALLOWED_ATTACHMENT_MIME_SET.has(rawType)
      ? (rawType as AttachmentAllowedMimeType)
      : null;
  }
  return file.name.trim().toLowerCase().endsWith('.pdf')
    ? 'application/pdf'
    : null;
}

/**
 * Validates that a browser-selected File is non-empty, a PDF (`application/pdf`),
 * and within the 50 MiB size limit.
 */
export function validateSelectedPdfFile(
  file: File,
  copy: AttachmentOutlineCopy,
):
  | { ok: true; mimeType: AttachmentAllowedMimeType; fileSizeBytes: number }
  | { ok: false; error: string } {
  if (file.size <= 0) {
    return { ok: false, error: copy.errors.emptyFile };
  }
  if (file.size > MAX_ATTACHMENT_FILE_SIZE_BYTES) {
    return { ok: false, error: copy.errors.fileTooLarge };
  }
  const resolvedMimeType = resolveSelectedPdfMimeType(file);
  if (!resolvedMimeType) {
    return { ok: false, error: copy.errors.unsupportedMimeType };
  }
  return {
    ok: true,
    mimeType: resolvedMimeType,
    fileSizeBytes: file.size,
  };
}

/**
 * Formats an Attachment size in bytes into localized KB or MB units.
 */
export function formatAttachmentFileSize(
  sizeBytes: number,
  copy: Pick<AttachmentOutlineCopy, 'kilobyteUnit' | 'megabyteUnit'>,
): string {
  if (sizeBytes >= 1024 * 1024) {
    return `${(sizeBytes / (1024 * 1024)).toFixed(2)} ${copy.megabyteUnit}`;
  }
  return `${Math.max(1, Math.round(sizeBytes / 1024))} ${copy.kilobyteUnit}`;
}

// Compute only after the size check. The API receives the digest, never the PDF bytes.
export async function pdfChecksumSha256(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    await file.arrayBuffer(),
  );
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

/**
 * Maps a failed Lecture PDF Attachment API call to localized Arabic UI copy.
 */
export function mapLectureAttachmentApiError(
  result: { status: number; code?: string },
  copy: AttachmentOutlineCopy,
): string {
  switch (result.code) {
    case LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_NOT_READY:
      return copy.errors.attachmentNotReady;
    case LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_UPLOAD_INCOMPLETE:
      return copy.errors.uploadIncomplete;
    case LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_INVALID_UPLOADED_FILE:
      return copy.errors.invalidUploadedFile;
    case LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_RETRY_NOT_ALLOWED:
      return copy.errors.retryNotAllowed;
    case LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_STORAGE_UNAVAILABLE:
      return copy.errors.storageUnavailable;
    case LECTURE_ATTACHMENT_ERROR_CODES.UNSUPPORTED_ATTACHMENT_MIME_TYPE:
      return copy.errors.unsupportedMimeType;
    case LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_FILE_TOO_LARGE:
      return copy.errors.fileTooLarge;
    case LECTURE_ITEM_ERROR_CODES.LECTURE_ITEM_NOT_FOUND:
      return copy.errors.notFound;
    case COURSE_ERROR_CODES.COURSE_NOT_EDITABLE:
      return copy.errors.notEditable;
    default:
      return result.status === 0
        ? copy.errors.networkError
        : copy.errors.actionFailed;
  }
}
