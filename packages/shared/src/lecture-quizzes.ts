import { z } from 'zod';
import { lectureItemTitleSchema } from './lecture-item-common.js';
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

function validateQuizQuestionOptions(
  type: QuizQuestionType,
  options: ReadonlyArray<{ isCorrect: boolean }>,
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

export const quizOptionSchema = z.object({
  id: z.uuid(),
  text: z.string().min(MIN_QUIZ_OPTION_TEXT_LENGTH),
  isCorrect: z.boolean(),
  sortOrder: z.int().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type QuizOption = z.infer<typeof quizOptionSchema>;

export const quizQuestionSchema = z
  .object({
    id: z.uuid(),
    type: quizQuestionTypeSchema,
    prompt: z.string().min(MIN_QUIZ_QUESTION_PROMPT_LENGTH),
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

export const saveQuizOptionInputSchema = z.object({
  text: quizOptionTextSchema,
  isCorrect: z.boolean({ error: QUIZ_OPTION_CORRECT_FLAG_ERROR_AR }),
});
export type SaveQuizOptionInput = z.infer<typeof saveQuizOptionInputSchema>;

export const saveQuizQuestionInputSchema = z
  .object({
    type: z.enum(QUIZ_QUESTION_TYPES, { error: QUIZ_QUESTION_TYPE_ERROR_AR }),
    prompt: quizQuestionPromptSchema,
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
