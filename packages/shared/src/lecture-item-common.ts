import { z } from 'zod';
import { catalogEntityIdSchema } from './catalog.js';
import { createNormalizedTitleSchema } from './validation-helpers.js';

export const MIN_LECTURE_ITEM_TITLE_LENGTH = 2;
export const MAX_LECTURE_ITEM_TITLE_LENGTH = 160;

export const LECTURE_ITEM_TYPES = ['VIDEO', 'ATTACHMENT', 'QUIZ'] as const;
export const lectureItemTypeSchema = z.enum(LECTURE_ITEM_TYPES);
export type LectureItemType = z.infer<typeof lectureItemTypeSchema>;

export const LECTURE_ITEM_ERROR_CODES = {
  LECTURE_ITEM_NOT_FOUND: 'LECTURE_ITEM_NOT_FOUND',
} as const;

export type LectureItemErrorCode =
  (typeof LECTURE_ITEM_ERROR_CODES)[keyof typeof LECTURE_ITEM_ERROR_CODES];

export const LECTURE_ITEM_TITLE_ERROR_AR = `يرجى إدخال عنوان عنصر المحاضرة (من ${MIN_LECTURE_ITEM_TITLE_LENGTH} إلى ${MAX_LECTURE_ITEM_TITLE_LENGTH} حرفاً).`;
export const CLIENT_UPLOAD_ID_ERROR_AR =
  'معرّف محاولة الرفع غير صالح (يجب أن يكون من 8 إلى 128 حرفاً من الأحرف الإنجليزية أو الأرقام أو الشرطات).';

export const lectureItemIdSchema = catalogEntityIdSchema;

export const lectureItemTitleSchema = createNormalizedTitleSchema(
  MIN_LECTURE_ITEM_TITLE_LENGTH,
  MAX_LECTURE_ITEM_TITLE_LENGTH,
  LECTURE_ITEM_TITLE_ERROR_AR,
);

export const clientUploadIdSchema = z
  .string({ error: CLIENT_UPLOAD_ID_ERROR_AR })
  .trim()
  .min(8, { error: CLIENT_UPLOAD_ID_ERROR_AR })
  .max(128, { error: CLIENT_UPLOAD_ID_ERROR_AR })
  .regex(/^[a-zA-Z0-9_-]+$/, { error: CLIENT_UPLOAD_ID_ERROR_AR });

// SHA-256 in the standard padded Base64 format required by Bunny S3.
export const BUNNY_STORAGE_CHECKSUM_PATTERN =
  '^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$';

export const bunnyStorageChecksumSha256Schema = z
  .string()
  .regex(new RegExp(BUNNY_STORAGE_CHECKSUM_PATTERN));
