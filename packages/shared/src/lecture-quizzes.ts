import { z } from 'zod';
import { catalogEntityIdSchema } from './catalog.js';
import { bunnyStorageDirectUploadAuthorizationSchema } from './lecture-attachments.js';
import {
  bunnyStorageChecksumSha256Schema,
  clientUploadIdSchema,
  lectureItemTitleSchema,
} from './lecture-item-common.js';
import { normalizeNumericInput } from './validation-helpers.js';

export const QUIZ_QUESTION_TYPES = ['MCQ', 'TRUE_FALSE'] as const;
export const quizQuestionTypeSchema = z.enum(QUIZ_QUESTION_TYPES);
export type QuizQuestionType = z.infer<typeof quizQuestionTypeSchema>;

export const DEFAULT_QUIZ_PASSING_SCORE_PERCENT = 50;
export const MIN_QUIZ_PASSING_SCORE_PERCENT = 1;
export const MAX_QUIZ_PASSING_SCORE_PERCENT = 100;
export const MIN_QUIZ_TIME_LIMIT_MINUTES = 1;
export const MAX_QUIZ_TIME_LIMIT_MINUTES = 300;
export const MIN_QUIZ_QUESTIONS = 1;
export const MAX_QUIZ_QUESTIONS = 100;
export const MIN_MCQ_OPTIONS = 2;
export const MAX_MCQ_OPTIONS = 6;
export const TRUE_FALSE_OPTIONS_COUNT = 2;
export const MIN_QUIZ_QUESTION_PROMPT_LENGTH = 1;
export const MAX_QUIZ_QUESTION_PROMPT_LENGTH = 2000;
export const MIN_QUIZ_OPTION_TEXT_LENGTH = 1;
export const MAX_QUIZ_OPTION_TEXT_LENGTH = 500;

export const QUIZ_IMAGE_STATUSES = ['UPLOADING', 'READY', 'FAILED'] as const;
export const quizImageStatusSchema = z.enum(QUIZ_IMAGE_STATUSES);
export type QuizImageStatus = z.infer<typeof quizImageStatusSchema>;

export const QUIZ_IMAGE_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;
export type QuizImageAllowedMimeType =
  (typeof QUIZ_IMAGE_ALLOWED_MIME_TYPES)[number];

export const MAX_QUIZ_IMAGE_FILE_NAME_LENGTH = 255;
export const MAX_QUIZ_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024;

export const QUIZ_IMAGE_ERROR_CODES = {
  QUIZ_IMAGE_NOT_FOUND: 'QUIZ_IMAGE_NOT_FOUND',
  QUIZ_IMAGE_NOT_READY: 'QUIZ_IMAGE_NOT_READY',
  QUIZ_IMAGE_UPLOAD_INCOMPLETE: 'QUIZ_IMAGE_UPLOAD_INCOMPLETE',
  QUIZ_IMAGE_UPLOAD_NOT_ALLOWED: 'QUIZ_IMAGE_UPLOAD_NOT_ALLOWED',
  QUIZ_IMAGE_FILE_TOO_LARGE: 'QUIZ_IMAGE_FILE_TOO_LARGE',
  QUIZ_IMAGE_INVALID_UPLOADED_FILE: 'QUIZ_IMAGE_INVALID_UPLOADED_FILE',
  UNSUPPORTED_QUIZ_IMAGE_MIME_TYPE: 'UNSUPPORTED_QUIZ_IMAGE_MIME_TYPE',
  QUIZ_IMAGE_STORAGE_UNAVAILABLE: 'QUIZ_IMAGE_STORAGE_UNAVAILABLE',
} as const;

export type QuizImageErrorCode =
  (typeof QUIZ_IMAGE_ERROR_CODES)[keyof typeof QUIZ_IMAGE_ERROR_CODES];

export const QUIZ_IMAGE_MIME_TYPE_ERROR_AR =
  'نوع الصورة غير مدعوم. يُسمح فقط بصور JPG وPNG وWEBP.';
export const QUIZ_IMAGE_FILE_SIZE_ERROR_AR =
  'حجم الصورة غير صالح أو يتجاوز الحد الأقصى المسموح (5 ميجابايت).';
export const QUIZ_IMAGE_FILE_NAME_ERROR_AR =
  'يرجى إرسال اسم ملف صورة صالح لا يتجاوز 255 حرفاً.';
export const QUIZ_IMAGE_ID_ERROR_AR = 'معرّف الصورة المرفقة غير صالح.';

export const QUIZ_PASSING_SCORE_ERROR_AR = `درجة النجاح يجب أن تكون عدداً صحيحاً من ${MIN_QUIZ_PASSING_SCORE_PERCENT}% إلى ${MAX_QUIZ_PASSING_SCORE_PERCENT}%.`;
export const QUIZ_TIME_LIMIT_ERROR_AR = `الحد الزمني للاختبار يجب أن يكون عدداً صحيحاً من ${MIN_QUIZ_TIME_LIMIT_MINUTES} إلى ${MAX_QUIZ_TIME_LIMIT_MINUTES} دقيقة، أو بدون حد زمني.`;
export const QUIZ_SHUFFLE_FLAG_ERROR_AR =
  'يرجى تحديد قيمة منطقية صحيحة لإعداد الترتيب العشوائي.';
export const QUIZ_QUESTIONS_REQUIRED_ERROR_AR = `يجب أن يحتوي الاختبار على سؤال واحد على الأقل وبحد أقصى ${MAX_QUIZ_QUESTIONS} سؤالاً.`;
export const QUIZ_QUESTION_TYPE_ERROR_AR =
  'نوع السؤال يجب أن يكون اختياراً من متعدد أو صح وخطأ.';
export const QUIZ_QUESTION_PROMPT_ERROR_AR = `يرجى إدخال نص السؤال (من حرف واحد إلى ${MAX_QUIZ_QUESTION_PROMPT_LENGTH} حرفاً).`;
export const QUIZ_OPTION_TEXT_ERROR_AR = `يرجى إدخال نص الاختيار (من حرف واحد إلى ${MAX_QUIZ_OPTION_TEXT_LENGTH} حرفاً).`;
export const QUIZ_OPTION_CORRECT_FLAG_ERROR_AR =
  'يرجى تحديد حالة صحة الاختيار بقيمة منطقية صالحة.';
export const QUIZ_MCQ_OPTIONS_COUNT_ERROR_AR = `سؤال الاختيار من متعدد يجب أن يحتوي على من ${MIN_MCQ_OPTIONS} إلى ${MAX_MCQ_OPTIONS} اختيارات.`;
export const QUIZ_TRUE_FALSE_OPTIONS_COUNT_ERROR_AR =
  'سؤال الصح والخطأ يجب أن يحتوي على اختيارين بالضبط.';
export const QUIZ_ANSWER_KEY_ERROR_AR =
  'يجب تحديد إجابة صحيحة واحدة بالضبط لكل سؤال.';

/**
 * Parses an ASCII or Arabic-Indic non-negative integer string, returning `null` if invalid or non-integer.
 */
export function parseQuizIntegerInput(raw: string): number | null {
  const normalized = normalizeNumericInput(raw);
  if (!/^\d+$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  return Number.isSafeInteger(value) ? value : null;
}

export const quizPassingScorePercentSchema = z
  .int({ error: QUIZ_PASSING_SCORE_ERROR_AR })
  .min(MIN_QUIZ_PASSING_SCORE_PERCENT, { error: QUIZ_PASSING_SCORE_ERROR_AR })
  .max(MAX_QUIZ_PASSING_SCORE_PERCENT, {
    error: QUIZ_PASSING_SCORE_ERROR_AR,
  });

export const quizTimeLimitMinutesSchema = z
  .int({ error: QUIZ_TIME_LIMIT_ERROR_AR })
  .min(MIN_QUIZ_TIME_LIMIT_MINUTES, { error: QUIZ_TIME_LIMIT_ERROR_AR })
  .max(MAX_QUIZ_TIME_LIMIT_MINUTES, { error: QUIZ_TIME_LIMIT_ERROR_AR });

export const quizQuestionPromptSchema = z
  .string({ error: QUIZ_QUESTION_PROMPT_ERROR_AR })
  .transform((value) => value.trim())
  .refine(
    (value) =>
      value.length >= MIN_QUIZ_QUESTION_PROMPT_LENGTH &&
      value.length <= MAX_QUIZ_QUESTION_PROMPT_LENGTH,
    { message: QUIZ_QUESTION_PROMPT_ERROR_AR },
  );

export const quizOptionTextSchema = z
  .string({ error: QUIZ_OPTION_TEXT_ERROR_AR })
  .transform((value) => value.trim())
  .refine(
    (value) =>
      value.length >= MIN_QUIZ_OPTION_TEXT_LENGTH &&
      value.length <= MAX_QUIZ_OPTION_TEXT_LENGTH,
    { message: QUIZ_OPTION_TEXT_ERROR_AR },
  );

const quizOptionOptionalTextSchema = z
  .string({ error: QUIZ_OPTION_TEXT_ERROR_AR })
  .transform((value) => value.trim())
  .refine((value) => value.length <= MAX_QUIZ_OPTION_TEXT_LENGTH, {
    message: QUIZ_OPTION_TEXT_ERROR_AR,
  });

export const quizImageIdSchema = catalogEntityIdSchema;

export const quizImageFileNameSchema = z
  .string({ error: QUIZ_IMAGE_FILE_NAME_ERROR_AR })
  .trim()
  .min(1, { error: QUIZ_IMAGE_FILE_NAME_ERROR_AR })
  .max(MAX_QUIZ_IMAGE_FILE_NAME_LENGTH, {
    error: QUIZ_IMAGE_FILE_NAME_ERROR_AR,
  });

export const quizImageAllowedMimeTypeSchema = z.enum(
  QUIZ_IMAGE_ALLOWED_MIME_TYPES,
  {
    error: QUIZ_IMAGE_MIME_TYPE_ERROR_AR,
  },
);

export const quizImageFileSizeBytesSchema = z
  .int({ error: QUIZ_IMAGE_FILE_SIZE_ERROR_AR })
  .min(1, { error: QUIZ_IMAGE_FILE_SIZE_ERROR_AR })
  .max(MAX_QUIZ_IMAGE_FILE_SIZE_BYTES, {
    error: QUIZ_IMAGE_FILE_SIZE_ERROR_AR,
  });

export const quizImageAssetSchema = z.object({
  id: z.uuid(),
  fileName: z.string().min(1),
  mimeType: quizImageAllowedMimeTypeSchema,
  fileSizeBytes: quizImageFileSizeBytesSchema,
  url: z.url(),
  urlExpiresAt: z.string(),
  uploadedAt: z.string(),
});
export type QuizImageAsset = z.infer<typeof quizImageAssetSchema>;

export const quizImageUploadSummarySchema = z
  .object({
    id: z.uuid(),
    status: quizImageStatusSchema,
    fileName: z.string().min(1),
    mimeType: quizImageAllowedMimeTypeSchema,
    fileSizeBytes: quizImageFileSizeBytesSchema,
    uploadedAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .superRefine((value, ctx) => {
    if (value.status === 'READY' && value.uploadedAt === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['uploadedAt'],
        message: 'Ready quiz image must record uploadedAt timestamp.',
      });
    }
  });
export type QuizImageUploadSummary = z.infer<
  typeof quizImageUploadSummarySchema
>;

export const createLectureQuizImageUploadInputSchema = z.object({
  fileName: quizImageFileNameSchema,
  mimeType: quizImageAllowedMimeTypeSchema,
  fileSizeBytes: quizImageFileSizeBytesSchema,
  checksumSha256: bunnyStorageChecksumSha256Schema,
  clientUploadId: clientUploadIdSchema.optional(),
});
export type CreateLectureQuizImageUploadInput = z.infer<
  typeof createLectureQuizImageUploadInputSchema
>;

export const quizImageUploadAttemptInputSchema = z.object({
  attemptId: z.uuid(),
});
export type QuizImageUploadAttemptInput = z.infer<
  typeof quizImageUploadAttemptInputSchema
>;

export const lectureQuizImageUploadResponseSchema = z.object({
  attemptId: z.uuid(),
  image: quizImageUploadSummarySchema,
  upload: bunnyStorageDirectUploadAuthorizationSchema,
});
export type LectureQuizImageUploadResponse = z.infer<
  typeof lectureQuizImageUploadResponseSchema
>;

export const lectureQuizImageCompleteResponseSchema = z.object({
  image: quizImageAssetSchema,
});
export type LectureQuizImageCompleteResponse = z.infer<
  typeof lectureQuizImageCompleteResponseSchema
>;

export const lectureQuizImageFailResponseSchema = z.object({
  image: quizImageUploadSummarySchema,
});
export type LectureQuizImageFailResponse = z.infer<
  typeof lectureQuizImageFailResponseSchema
>;

function validateQuizQuestionOptions(
  type: QuizQuestionType,
  options: ReadonlyArray<{ text: string; isCorrect: boolean }>,
  ctx: z.RefinementCtx,
): void {
  if (
    type === 'MCQ' &&
    (options.length < MIN_MCQ_OPTIONS || options.length > MAX_MCQ_OPTIONS)
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['options'],
      message: QUIZ_MCQ_OPTIONS_COUNT_ERROR_AR,
    });
    return;
  }

  if (type === 'TRUE_FALSE' && options.length !== TRUE_FALSE_OPTIONS_COUNT) {
    ctx.addIssue({
      code: 'custom',
      path: ['options'],
      message: QUIZ_TRUE_FALSE_OPTIONS_COUNT_ERROR_AR,
    });
    return;
  }

  let correctCount = 0;
  for (const option of options) {
    if (option.isCorrect) {
      correctCount += 1;
    }
  }

  if (correctCount !== 1) {
    ctx.addIssue({
      code: 'custom',
      path: ['options'],
      message: QUIZ_ANSWER_KEY_ERROR_AR,
    });
  }

  if (type === 'TRUE_FALSE') {
    options.forEach((option, oIndex) => {
      if (option.text.trim().length < MIN_QUIZ_OPTION_TEXT_LENGTH) {
        ctx.addIssue({
          code: 'custom',
          path: ['options', oIndex, 'text'],
          message: QUIZ_OPTION_TEXT_ERROR_AR,
        });
      }
    });
  }
}

export const lectureQuizSummarySchema = z.object({
  id: z.uuid(),
  passingScorePercent: quizPassingScorePercentSchema,
  timeLimitMinutes: quizTimeLimitMinutesSchema.nullable(),
  shuffleQuestions: z.boolean(),
  shuffleOptions: z.boolean(),
  questionCount: z.int().min(MIN_QUIZ_QUESTIONS),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type LectureQuizSummary = z.infer<typeof lectureQuizSummarySchema>;

export const quizOptionSchema = z
  .object({
    id: z.uuid(),
    text: z.string().max(MAX_QUIZ_OPTION_TEXT_LENGTH),
    image: quizImageAssetSchema.nullable(),
    isCorrect: z.boolean(),
    sortOrder: z.int().min(1),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .superRefine((value, ctx) => {
    if (
      value.text.trim().length < MIN_QUIZ_OPTION_TEXT_LENGTH &&
      value.image === null
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['text'],
        message: QUIZ_OPTION_TEXT_ERROR_AR,
      });
    }
  });
export type QuizOption = z.infer<typeof quizOptionSchema>;

export const quizQuestionSchema = z
  .object({
    id: z.uuid(),
    type: quizQuestionTypeSchema,
    prompt: z.string().min(MIN_QUIZ_QUESTION_PROMPT_LENGTH),
    image: quizImageAssetSchema.nullable(),
    sortOrder: z.int().min(1),
    options: z.array(quizOptionSchema),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .superRefine((value, ctx) => {
    validateQuizQuestionOptions(value.type, value.options, ctx);
  });
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;

export const lectureQuizDetailSchema = lectureQuizSummarySchema
  .extend({
    questions: z
      .array(quizQuestionSchema)
      .min(MIN_QUIZ_QUESTIONS)
      .max(MAX_QUIZ_QUESTIONS),
  })
  .superRefine((value, ctx) => {
    if (value.questionCount !== value.questions.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['questionCount'],
        message: 'questionCount must match the number of quiz questions.',
      });
    }
  });
export type LectureQuizDetail = z.infer<typeof lectureQuizDetailSchema>;

export const saveQuizOptionInputSchema = z
  .object({
    text: quizOptionOptionalTextSchema,
    isCorrect: z.boolean({ error: QUIZ_OPTION_CORRECT_FLAG_ERROR_AR }),
    imageId: z.uuid({ error: QUIZ_IMAGE_ID_ERROR_AR }).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.text.length < MIN_QUIZ_OPTION_TEXT_LENGTH && !value.imageId) {
      ctx.addIssue({
        code: 'custom',
        path: ['text'],
        message: QUIZ_OPTION_TEXT_ERROR_AR,
      });
    }
  });
export type SaveQuizOptionInput = z.infer<typeof saveQuizOptionInputSchema>;

export const saveQuizQuestionInputSchema = z
  .object({
    type: z.enum(QUIZ_QUESTION_TYPES, { error: QUIZ_QUESTION_TYPE_ERROR_AR }),
    prompt: quizQuestionPromptSchema,
    imageId: z.uuid({ error: QUIZ_IMAGE_ID_ERROR_AR }).nullable().optional(),
    options: z.array(saveQuizOptionInputSchema, {
      error: QUIZ_MCQ_OPTIONS_COUNT_ERROR_AR,
    }),
  })
  .superRefine((value, ctx) => {
    validateQuizQuestionOptions(value.type, value.options, ctx);
  });
export type SaveQuizQuestionInput = z.infer<typeof saveQuizQuestionInputSchema>;

export const saveLectureQuizItemInputSchema = z.object({
  title: lectureItemTitleSchema,
  passingScorePercent: quizPassingScorePercentSchema,
  timeLimitMinutes: quizTimeLimitMinutesSchema.nullable(),
  shuffleQuestions: z.boolean({ error: QUIZ_SHUFFLE_FLAG_ERROR_AR }),
  shuffleOptions: z.boolean({ error: QUIZ_SHUFFLE_FLAG_ERROR_AR }),
  questions: z
    .array(saveQuizQuestionInputSchema, {
      error: QUIZ_QUESTIONS_REQUIRED_ERROR_AR,
    })
    .min(MIN_QUIZ_QUESTIONS, { error: QUIZ_QUESTIONS_REQUIRED_ERROR_AR })
    .max(MAX_QUIZ_QUESTIONS, { error: QUIZ_QUESTIONS_REQUIRED_ERROR_AR }),
});
export type SaveLectureQuizItemInput = z.infer<
  typeof saveLectureQuizItemInputSchema
>;
