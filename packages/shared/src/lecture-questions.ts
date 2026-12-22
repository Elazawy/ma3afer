import { z } from 'zod';
import { bunnyStorageChecksumSha256Schema } from './lecture-item-common.js';

const answerPrefix = 'answer-';

export function lectureAnswerAnchor(questionId: string) {
  return answerPrefix + questionId;
}

export function linkedLectureAnswerId(hash: string) {
  const prefix = '#' + answerPrefix;
  return hash.startsWith(prefix) ? hash.slice(prefix.length) : undefined;
}

export const MAX_LECTURE_MESSAGE_LENGTH = 2000;
export const MAX_LECTURE_MESSAGE_IMAGES = 4;
export const MAX_LECTURE_MESSAGE_IMAGE_BYTES = 5 * 1024 * 1024;
export const LECTURE_MESSAGE_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const lectureImageUploadSchema = z.strictObject({
  mimeType: z.enum(LECTURE_MESSAGE_IMAGE_TYPES),
  fileSizeBytes: z.int().positive().max(MAX_LECTURE_MESSAGE_IMAGE_BYTES),
  checksumSha256: bunnyStorageChecksumSha256Schema,
});
export type LectureImageUpload = z.infer<typeof lectureImageUploadSchema>;

export const lectureMessageSchema = z
  .strictObject({
    text: z
      .string()
      .trim()
      .max(MAX_LECTURE_MESSAGE_LENGTH, 'النص أطول من الحد المسموح.')
      .refine((text) => !text.includes('\0'), 'النص يحتوي على رمز غير صالح.')
      .default(''),
    imageIds: z
      .array(z.uuid().toLowerCase())
      .max(MAX_LECTURE_MESSAGE_IMAGES)
      .refine((ids) => new Set(ids).size === ids.length, 'لا تكرر نفس الصورة.')
      .default([]),
  })
  .refine(
    ({ text, imageIds }) => text || imageIds.length,
    'اكتب نصًا أو أرفق صورة.',
  );
export type LectureMessage = z.infer<typeof lectureMessageSchema>;
