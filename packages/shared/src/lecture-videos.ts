import { z } from 'zod';
import { lectureAttachmentSchema } from './lecture-attachments.js';
import { lectureQuizSummarySchema } from './lecture-quizzes.js';
import {
  CLIENT_UPLOAD_ID_ERROR_AR,
  LECTURE_ITEM_ERROR_CODES,
  LECTURE_ITEM_TITLE_ERROR_AR,
  LECTURE_ITEM_TYPES,
  MAX_LECTURE_ITEM_TITLE_LENGTH,
  MIN_LECTURE_ITEM_TITLE_LENGTH,
  clientUploadIdSchema,
  lectureItemIdSchema,
  lectureItemTitleSchema,
  lectureItemTypeSchema,
  type LectureItemErrorCode,
  type LectureItemType,
} from './lecture-item-common.js';
import { hasUniqueIds } from './validation-helpers.js';

export {
  CLIENT_UPLOAD_ID_ERROR_AR,
  LECTURE_ITEM_ERROR_CODES,
  LECTURE_ITEM_TITLE_ERROR_AR,
  LECTURE_ITEM_TYPES,
  MAX_LECTURE_ITEM_TITLE_LENGTH,
  MIN_LECTURE_ITEM_TITLE_LENGTH,
  clientUploadIdSchema,
  lectureItemIdSchema,
  lectureItemTitleSchema,
  lectureItemTypeSchema,
  type LectureItemErrorCode,
  type LectureItemType,
};

export const lectureVideoViewCountSchema = z.object({
  id: lectureItemIdSchema,
  title: lectureItemTitleSchema,
  viewCount: z.int().nonnegative(),
});
export type LectureVideoViewCount = z.infer<typeof lectureVideoViewCountSchema>;

export const VIDEO_STATUSES = [
  'UPLOADING',
  'PROCESSING',
  'READY',
  'FAILED',
] as const;
export const videoStatusSchema = z.enum(VIDEO_STATUSES);
export type VideoStatus = z.infer<typeof videoStatusSchema>;

export const MAX_VIDEO_FILE_NAME_LENGTH = 255;
export const MAX_VIDEO_FILE_SIZE_BYTES = 5 * 1024 * 1024 * 1024;
export const MAX_VIDEO_FAILURE_REASON_LENGTH = 500;

export const VIDEO_ALLOWED_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-matroska',
  'video/x-msvideo',
  'video/mpeg',
  'video/mp2t',
] as const;
export type VideoAllowedMimeType = (typeof VIDEO_ALLOWED_MIME_TYPES)[number];

export const LECTURE_VIDEO_ERROR_CODES = {
  LECTURE_ITEM_NOT_FOUND: LECTURE_ITEM_ERROR_CODES.LECTURE_ITEM_NOT_FOUND,
  VIDEO_NOT_READY: 'VIDEO_NOT_READY',
  VIDEO_RETRY_NOT_ALLOWED: 'VIDEO_RETRY_NOT_ALLOWED',
  VIDEO_PROVIDER_UNAVAILABLE: 'VIDEO_PROVIDER_UNAVAILABLE',
  INVALID_BUNNY_WEBHOOK_SIGNATURE: 'INVALID_BUNNY_WEBHOOK_SIGNATURE',
  UNSUPPORTED_VIDEO_MIME_TYPE: 'UNSUPPORTED_VIDEO_MIME_TYPE',
  VIDEO_FILE_TOO_LARGE: 'VIDEO_FILE_TOO_LARGE',
} as const;

export type LectureVideoErrorCode =
  (typeof LECTURE_VIDEO_ERROR_CODES)[keyof typeof LECTURE_VIDEO_ERROR_CODES];

export const VIDEO_MIME_TYPE_ERROR_AR =
  'نوع ملف الفيديو غير مدعوم. الأنواع المدعومة: MP4، WEBM، MOV، MKV، AVI، MPEG.';
export const VIDEO_FILE_SIZE_ERROR_AR =
  'حجم ملف الفيديو غير صالح أو يتجاوز الحد الأقصى المسموح (5 جيجابايت).';
export const VIDEO_FILE_NAME_ERROR_AR =
  'يرجى إرسال اسم ملف فيديو صالح لا يتجاوز 255 حرفاً.';
export const VIDEO_FAILURE_REASON_ERROR_AR =
  'سبب فشل الرفع يجب أن يكون نصاً لا يتجاوز 500 حرف.';
export const DEFAULT_VIDEO_FAILURE_REASON_AR =
  'فشل رفع الفيديو إلى مزوّد البث. يمكنك إعادة الرفع للمحاولة مجدداً.';
const VIDEO_REORDER_IDS_NON_EMPTY_ERROR_AR =
  'يجب إرسال قائمة مرتبة صالحة لعناصر المحاضرة.';
const VIDEO_REORDER_IDS_UNIQUE_ERROR_AR =
  'قائمة ترتيب عناصر المحاضرة يجب ألا تحتوي على تكرار.';

export const videoFileNameSchema = z
  .string({ error: VIDEO_FILE_NAME_ERROR_AR })
  .trim()
  .min(1, { error: VIDEO_FILE_NAME_ERROR_AR })
  .max(MAX_VIDEO_FILE_NAME_LENGTH, { error: VIDEO_FILE_NAME_ERROR_AR });

export const videoAllowedMimeTypeSchema = z.enum(VIDEO_ALLOWED_MIME_TYPES, {
  error: VIDEO_MIME_TYPE_ERROR_AR,
});

export const videoFileSizeBytesSchema = z
  .int({ error: VIDEO_FILE_SIZE_ERROR_AR })
  .min(1, { error: VIDEO_FILE_SIZE_ERROR_AR })
  .max(MAX_VIDEO_FILE_SIZE_BYTES, { error: VIDEO_FILE_SIZE_ERROR_AR });

export const lectureVideoSchema = z
  .object({
    id: z.uuid(),
    status: videoStatusSchema,
    drmReady: z.boolean(),
    encodeProgress: z.int().min(0).max(100),
    durationSeconds: z.int().min(0).nullable(),
    fileName: z.string().nullable(),
    mimeType: z.string().nullable(),
    fileSizeBytes: z.int().min(1).nullable(),
    failureReason: z.string().nullable(),
    uploadedAt: z.string().nullable(),
    readyAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .superRefine((value, ctx) => {
    if (value.status === 'READY' && !value.drmReady) {
      ctx.addIssue({
        code: 'custom',
        path: ['drmReady'],
        message: 'Ready video must have completed DRM preparation.',
      });
    }
  });
export type LectureVideo = z.infer<typeof lectureVideoSchema>;

export const courseLectureItemSchema = z
  .object({
    id: z.uuid(),
    lectureId: z.uuid(),
    type: lectureItemTypeSchema,
    title: z.string(),
    sortOrder: z.int().min(1),
    video: lectureVideoSchema.nullable(),
    attachment: lectureAttachmentSchema.nullable(),
    quiz: lectureQuizSummarySchema.nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .superRefine((value, ctx) => {
    if (
      value.type === 'VIDEO' &&
      (value.video === null || value.attachment !== null || value.quiz !== null)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['video'],
        message:
          'VIDEO Lecture Item must contain video payload and no attachment or quiz payload.',
      });
    }
    if (
      value.type === 'ATTACHMENT' &&
      (value.attachment === null || value.video !== null || value.quiz !== null)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['attachment'],
        message:
          'ATTACHMENT Lecture Item must contain attachment payload and no video or quiz payload.',
      });
    }
    if (
      value.type === 'QUIZ' &&
      (value.quiz === null || value.video !== null || value.attachment !== null)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['quiz'],
        message:
          'QUIZ Lecture Item must contain quiz payload and no video or attachment payload.',
      });
    }
  });
export type CourseLectureItem = z.infer<typeof courseLectureItemSchema>;

const optionalVideoUploadMetadataShape = {
  fileName: videoFileNameSchema.optional(),
  mimeType: videoAllowedMimeTypeSchema.optional(),
  fileSizeBytes: videoFileSizeBytesSchema.optional(),
  clientUploadId: clientUploadIdSchema.optional(),
};

export const createLectureVideoItemInputSchema = z.object({
  title: lectureItemTitleSchema,
  ...optionalVideoUploadMetadataShape,
});
export type CreateLectureVideoItemInput = z.infer<
  typeof createLectureVideoItemInputSchema
>;

export const reportLectureVideoUploadFailureInputSchema = z.object({
  reason: z
    .string({ error: VIDEO_FAILURE_REASON_ERROR_AR })
    .trim()
    .min(1, { error: VIDEO_FAILURE_REASON_ERROR_AR })
    .max(MAX_VIDEO_FAILURE_REASON_LENGTH, {
      error: VIDEO_FAILURE_REASON_ERROR_AR,
    })
    .optional(),
});
export type ReportLectureVideoUploadFailureInput = z.infer<
  typeof reportLectureVideoUploadFailureInputSchema
>;

export const retryLectureVideoUploadInputSchema = z.object(
  optionalVideoUploadMetadataShape,
);
export type RetryLectureVideoUploadInput = z.infer<
  typeof retryLectureVideoUploadInputSchema
>;

export const reorderLectureItemsInputSchema = z.object({
  itemIds: z
    .array(lectureItemIdSchema, {
      error: VIDEO_REORDER_IDS_NON_EMPTY_ERROR_AR,
    })
    .min(1, { error: VIDEO_REORDER_IDS_NON_EMPTY_ERROR_AR })
    .refine(hasUniqueIds, { message: VIDEO_REORDER_IDS_UNIQUE_ERROR_AR }),
});
export type ReorderLectureItemsInput = z.infer<
  typeof reorderLectureItemsInputSchema
>;

export const bunnyDirectUploadAuthorizationSchema = z.object({
  provider: z.literal('BUNNY_STREAM'),
  protocol: z.literal('TUS'),
  endpoint: z.url(),
  libraryId: z.string().min(1),
  videoId: z.string().min(1),
  authorizationSignature: z.string().min(1),
  authorizationExpire: z.int().positive(),
  expiresAt: z.string(),
});
export type BunnyDirectUploadAuthorization = z.infer<
  typeof bunnyDirectUploadAuthorizationSchema
>;

export const teacherVideoPlaybackResponseSchema = z.object({
  itemId: z.uuid(),
  videoId: z.uuid(),
  provider: z.literal('BUNNY_STREAM'),
  embedUrl: z.url(),
  expiresAt: z.string(),
  drmEnabled: z.boolean(),
  durationSeconds: z.int().min(0).nullable(),
});
export type TeacherVideoPlaybackResponse = z.infer<
  typeof teacherVideoPlaybackResponseSchema
>;

export const freePreviewPlaybackResponseSchema =
  teacherVideoPlaybackResponseSchema.pick({
    embedUrl: true,
    expiresAt: true,
    drmEnabled: true,
  });
export type FreePreviewPlaybackResponse = z.infer<
  typeof freePreviewPlaybackResponseSchema
>;

export const bunnyStreamWebhookPayloadSchema = z.object({
  VideoLibraryId: z.union([z.int().positive(), z.string().trim().min(1)]),
  VideoGuid: z.string().trim().min(1),
  Status: z.int().min(0).max(20),
  EventId: z.string().trim().min(1).optional(),
  Timestamp: z.string().optional(),
  IsLiveStreamWebhook: z.boolean().optional(),
});
export type BunnyStreamWebhookPayload = z.infer<
  typeof bunnyStreamWebhookPayloadSchema
>;

export const bunnyStreamWebhookResponseSchema = z.object({
  received: z.literal(true),
  applied: z.boolean(),
  status: videoStatusSchema.nullable(),
});
export type BunnyStreamWebhookResponse = z.infer<
  typeof bunnyStreamWebhookResponseSchema
>;

export const MAX_PLAYBACK_SEGMENTS = 64;

export const playbackUpdateSchema = z.strictObject({
  sessionId: z.uuid(),
  stop: z.boolean().optional(),
  segments: z
    .array(
      z
        .strictObject({
          startMs: z.int().nonnegative(),
          endMs: z.int().positive(),
        })
        .refine((segment) => segment.endMs > segment.startMs),
    )
    .max(MAX_PLAYBACK_SEGMENTS)
    .optional(),
});

export type PlaybackUpdate = z.infer<typeof playbackUpdateSchema>;

export type WatchedSegments = NonNullable<PlaybackUpdate['segments']>;

export function lectureCompleted(
  items: readonly { type: LectureItemType; watchedPercent?: number }[],
) {
  const videos = items.filter((item) => item.type === 'VIDEO');
  return (
    videos.length > 0 &&
    videos.every((video) => (video.watchedPercent ?? 0) >= 95)
  );
}
