import {
  COURSE_ERROR_CODES,
  LECTURE_VIDEO_ERROR_CODES,
  MAX_VIDEO_FILE_SIZE_BYTES,
  VIDEO_ALLOWED_MIME_TYPES,
  type CourseLectureItem,
  type CourseSection,
  type VideoAllowedMimeType,
  type VideoStatus,
} from '@ma3afer/shared';
import type { CourseOutlineCopy } from './course-outline-helpers';

export type VideoOutlineCopy = CourseOutlineCopy['videos'];

export const VIDEO_STATUS_BADGE_VARIANT: Record<
  VideoStatus,
  'default' | 'accent' | 'ink' | 'alert'
> = {
  UPLOADING: 'default',
  PROCESSING: 'ink',
  READY: 'accent',
  FAILED: 'alert',
};

const ALLOWED_VIDEO_MIME_SET = new Set<string>(VIDEO_ALLOWED_MIME_TYPES);

const EXTENSION_MIME_MAP: Record<string, VideoAllowedMimeType> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  mpeg: 'video/mpeg',
  mpg: 'video/mpeg',
  ts: 'video/mp2t',
  m2ts: 'video/mp2t',
};

/**
 * Resolves an allowed video MIME type from `file.type` or, when browsers omit
 * `file.type` (common for `.mkv`, `.avi`, `.ts`), from the filename extension.
 */
export function resolveSelectedVideoMimeType(
  file: Pick<File, 'name' | 'type'>,
): VideoAllowedMimeType | null {
  const rawType = file.type.trim().toLowerCase();
  if (rawType.length > 0) {
    return ALLOWED_VIDEO_MIME_SET.has(rawType)
      ? (rawType as VideoAllowedMimeType)
      : null;
  }
  const dotIndex = file.name.lastIndexOf('.');
  if (dotIndex < 0) {
    return null;
  }
  const ext = file.name.slice(dotIndex + 1).toLowerCase();
  return EXTENSION_MIME_MAP[ext] ?? null;
}

/**
 * Merges a single synced `CourseLectureItem` into the latest `sections` tree
 * without overwriting concurrent outline reorders or newly added items.
 */
export function mergeSyncedLectureItem(
  sections: CourseSection[],
  updatedItem: CourseLectureItem,
): CourseSection[] {
  let changed = false;
  const nextSections = sections.map((section) => {
    let sectionChanged = false;
    const nextLectures = section.lectures.map((lecture) => {
      if (lecture.id !== updatedItem.lectureId) {
        return lecture;
      }
      const itemIndex = lecture.items.findIndex(
        (item) => item.id === updatedItem.id,
      );
      if (itemIndex < 0) {
        return lecture;
      }
      const existingItem = lecture.items[itemIndex];
      if (
        existingItem &&
        existingItem.updatedAt === updatedItem.updatedAt &&
        existingItem.video?.updatedAt === updatedItem.video?.updatedAt &&
        existingItem.video?.status === updatedItem.video?.status &&
        existingItem.video?.encodeProgress ===
          updatedItem.video?.encodeProgress &&
        existingItem.video?.drmReady === updatedItem.video?.drmReady
      ) {
        return lecture;
      }
      const nextItems = [...lecture.items];
      nextItems[itemIndex] = {
        ...updatedItem,
        sortOrder: existingItem?.sortOrder ?? updatedItem.sortOrder,
      };
      sectionChanged = true;
      changed = true;
      return { ...lecture, items: nextItems };
    });
    return sectionChanged ? { ...section, lectures: nextLectures } : section;
  });
  return changed ? nextSections : sections;
}

/**
 * Formats integer seconds as `MM:SS` or `H:MM:SS`.
 */
export function formatVideoDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remSeconds = safeSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(remSeconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(remSeconds).padStart(2, '0')}`;
}

/**
 * Derives a clean default Lecture Item title from a selected file's name.
 */
export function deriveTitleFromFileName(fileName: string): string {
  const withoutExtension = fileName.replace(/\.[^.]+$/, '');
  return withoutExtension.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Validates that a browser-selected File is non-empty, an allowed video MIME
 * type, and within the 5 GiB limit.
 */
export function validateSelectedVideoFile(
  file: File,
  copy: VideoOutlineCopy,
):
  | { ok: true; mimeType: VideoAllowedMimeType; fileSizeBytes: number }
  | { ok: false; error: string } {
  if (file.size <= 0) {
    return { ok: false, error: copy.errors.emptyFile };
  }
  if (file.size > MAX_VIDEO_FILE_SIZE_BYTES) {
    return { ok: false, error: copy.errors.fileTooLarge };
  }
  const resolvedMimeType = resolveSelectedVideoMimeType(file);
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
 * Maps a failed Lecture Video API call to localized Arabic UI copy.
 */
export function mapLectureVideoApiError(
  result: { status: number; code?: string },
  copy: VideoOutlineCopy,
): string {
  switch (result.code) {
    case LECTURE_VIDEO_ERROR_CODES.VIDEO_NOT_READY:
      return copy.errors.videoNotReady;
    case LECTURE_VIDEO_ERROR_CODES.VIDEO_RETRY_NOT_ALLOWED:
      return copy.errors.retryNotAllowed;
    case LECTURE_VIDEO_ERROR_CODES.VIDEO_PROVIDER_UNAVAILABLE:
      return copy.errors.providerUnavailable;
    case LECTURE_VIDEO_ERROR_CODES.UNSUPPORTED_VIDEO_MIME_TYPE:
      return copy.errors.unsupportedMimeType;
    case LECTURE_VIDEO_ERROR_CODES.VIDEO_FILE_TOO_LARGE:
      return copy.errors.fileTooLarge;
    case LECTURE_VIDEO_ERROR_CODES.LECTURE_ITEM_NOT_FOUND:
      return copy.errors.notFound;
    case COURSE_ERROR_CODES.COURSE_NOT_EDITABLE:
      return copy.errors.notEditable;
    default:
      return result.status === 0
        ? copy.errors.networkError
        : copy.errors.actionFailed;
  }
}

/**
 * Generates an idempotency key for a single upload/retry initiation attempt.
 */
export function generateClientUploadId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `upload-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}
