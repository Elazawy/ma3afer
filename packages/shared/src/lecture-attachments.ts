import { z } from 'zod';
import {
  clientUploadIdSchema,
  lectureItemTitleSchema,
} from './lecture-item-common.js';

export const ATTACHMENT_STATUSES = ['UPLOADING', 'READY', 'FAILED'] as const;
export const attachmentStatusSchema = z.enum(ATTACHMENT_STATUSES);
export type AttachmentStatus = z.infer<typeof attachmentStatusSchema>;

export const ATTACHMENT_ALLOWED_MIME_TYPES = ['application/pdf'] as const;
export type AttachmentAllowedMimeType =
  (typeof ATTACHMENT_ALLOWED_MIME_TYPES)[number];

export const MAX_ATTACHMENT_FILE_NAME_LENGTH = 255;
export const MAX_ATTACHMENT_FILE_SIZE_BYTES = 50 * 1024 * 1024;
export const ATTACHMENT_FAILURE_CODES = [
  'ATTACHMENT_UPLOAD_FAILED',
  'ATTACHMENT_FILE_TOO_LARGE',
  'ATTACHMENT_INVALID_UPLOADED_FILE',
] as const;
export type AttachmentFailureCode = (typeof ATTACHMENT_FAILURE_CODES)[number];

export const LECTURE_ATTACHMENT_ERROR_CODES = {
  ATTACHMENT_NOT_READY: 'ATTACHMENT_NOT_READY',
  ATTACHMENT_UPLOAD_INCOMPLETE: 'ATTACHMENT_UPLOAD_INCOMPLETE',
  ATTACHMENT_RETRY_NOT_ALLOWED: 'ATTACHMENT_RETRY_NOT_ALLOWED',
  ATTACHMENT_STORAGE_UNAVAILABLE: 'ATTACHMENT_STORAGE_UNAVAILABLE',
  ATTACHMENT_INVALID_UPLOADED_FILE: 'ATTACHMENT_INVALID_UPLOADED_FILE',
  UNSUPPORTED_ATTACHMENT_MIME_TYPE: 'UNSUPPORTED_ATTACHMENT_MIME_TYPE',
  ATTACHMENT_FILE_TOO_LARGE: 'ATTACHMENT_FILE_TOO_LARGE',
} as const;

export type LectureAttachmentErrorCode =
  (typeof LECTURE_ATTACHMENT_ERROR_CODES)[keyof typeof LECTURE_ATTACHMENT_ERROR_CODES];

export const ATTACHMENT_MIME_TYPE_ERROR_AR =
  'نوع الملف المرفق غير مدعوم. يُسمح بملفات PDF فقط (application/pdf).';
export const ATTACHMENT_FILE_SIZE_ERROR_AR =
  'حجم ملف PDF غير صالح أو يتجاوز الحد الأقصى المسموح (50 ميجابايت).';
export const ATTACHMENT_FILE_NAME_ERROR_AR =
  'يرجى إرسال اسم ملف PDF صالح لا يتجاوز 255 حرفاً.';
// SHA-256 in the standard padded Base64 format required by Bunny S3.
export const ATTACHMENT_CHECKSUM_PATTERN =
  '^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$';
const checksumSha256Schema = z
  .string()
  .regex(new RegExp(ATTACHMENT_CHECKSUM_PATTERN));

export const attachmentFileNameSchema = z
  .string({ error: ATTACHMENT_FILE_NAME_ERROR_AR })
  .trim()
  .min(1, { error: ATTACHMENT_FILE_NAME_ERROR_AR })
  .max(MAX_ATTACHMENT_FILE_NAME_LENGTH, {
    error: ATTACHMENT_FILE_NAME_ERROR_AR,
  });

export const attachmentAllowedMimeTypeSchema = z.enum(
  ATTACHMENT_ALLOWED_MIME_TYPES,
  {
    error: ATTACHMENT_MIME_TYPE_ERROR_AR,
  },
);

export const attachmentFileSizeBytesSchema = z
  .int({ error: ATTACHMENT_FILE_SIZE_ERROR_AR })
  .min(1, { error: ATTACHMENT_FILE_SIZE_ERROR_AR })
  .max(MAX_ATTACHMENT_FILE_SIZE_BYTES, {
    error: ATTACHMENT_FILE_SIZE_ERROR_AR,
  });

export const lectureAttachmentSchema = z
  .object({
    id: z.uuid(),
    status: attachmentStatusSchema,
    fileName: z.string().min(1),
    mimeType: attachmentAllowedMimeTypeSchema,
    fileSizeBytes: attachmentFileSizeBytesSchema,
    failureCode: z.enum(ATTACHMENT_FAILURE_CODES).nullable(),
    uploadedAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .superRefine((value, ctx) => {
    if (value.status === 'READY' && value.uploadedAt === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['uploadedAt'],
        message: 'Ready attachment must record uploadedAt timestamp.',
      });
    }
  });
export type LectureAttachment = z.infer<typeof lectureAttachmentSchema>;

export const bunnyStorageDirectUploadAuthorizationSchema = z.object({
  provider: z.literal('BUNNY_STORAGE'),
  method: z.literal('PUT'),
  uploadUrl: z.url(),
  headers: z.record(z.string(), z.string()),
  maxSizeBytes: z.int().positive(),
  expiresAt: z.string(),
});
export type BunnyStorageDirectUploadAuthorization = z.infer<
  typeof bunnyStorageDirectUploadAuthorizationSchema
>;

export const retryLectureAttachmentUploadInputSchema = z.object({
  fileName: attachmentFileNameSchema,
  mimeType: attachmentAllowedMimeTypeSchema,
  fileSizeBytes: attachmentFileSizeBytesSchema,
  checksumSha256: checksumSha256Schema,
  clientUploadId: clientUploadIdSchema.optional(),
});

export const createLectureAttachmentItemInputSchema =
  retryLectureAttachmentUploadInputSchema.extend({
    title: lectureItemTitleSchema,
  });
export type CreateLectureAttachmentItemInput = z.infer<
  typeof createLectureAttachmentItemInputSchema
>;

export const attachmentUploadAttemptInputSchema = z.object({
  attemptId: z.uuid(),
});
export type AttachmentUploadAttemptInput = z.infer<
  typeof attachmentUploadAttemptInputSchema
>;

export type RetryLectureAttachmentUploadInput = z.infer<
  typeof retryLectureAttachmentUploadInputSchema
>;

export const teacherAttachmentAccessResponseSchema = z.object({
  itemId: z.uuid(),
  attachmentId: z.uuid(),
  provider: z.literal('BUNNY_STORAGE'),
  url: z.url(),
  expiresAt: z.string(),
  fileName: z.string().min(1),
  mimeType: attachmentAllowedMimeTypeSchema,
  fileSizeBytes: attachmentFileSizeBytesSchema,
});
export type TeacherAttachmentAccessResponse = z.infer<
  typeof teacherAttachmentAccessResponseSchema
>;
