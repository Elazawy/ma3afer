import {
  COURSE_ERROR_CODES,
  DEFAULT_QUIZ_PASSING_SCORE_PERCENT,
  LECTURE_ATTACHMENT_ERROR_CODES,
  LECTURE_ITEM_ERROR_CODES,
  MAX_MCQ_OPTIONS,
  MAX_QUIZ_IMAGE_FILE_SIZE_BYTES,
  MIN_MCQ_OPTIONS,
  ONBOARDING_ERROR_CODES,
  QUIZ_IMAGE_ALLOWED_MIME_TYPES,
  QUIZ_IMAGE_ERROR_CODES,
  TRUE_FALSE_OPTIONS_COUNT,
  parseQuizIntegerInput,
  saveLectureQuizItemInputSchema,
  type CourseLectureItem,
  type LectureQuizDetail,
  type QuizImageAllowedMimeType,
  type QuizImageAsset,
  type QuizQuestionType,
  type SaveLectureQuizItemInput,
} from '@ma3afer/shared';
import type { CourseOutlineCopy } from './course-outline-helpers';

export type QuizOutlineCopy = CourseOutlineCopy['quizzes'];

export interface QuizOptionDraft {
  localId: string;
  text: string;
  image: QuizImageAsset | null;
  isCorrect: boolean;
}

export interface QuizQuestionDraft {
  localId: string;
  type: QuizQuestionType;
  prompt: string;
  image: QuizImageAsset | null;
  options: QuizOptionDraft[];
}

export interface QuizFormDraft {
  title: string;
  passingScoreInput: string;
  timeLimitInput: string;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  questions: QuizQuestionDraft[];
}

export interface QuizQuestionValidationError {
  prompt?: string;
  options?: string;
  optionTexts: Record<string, string>;
}

export interface QuizFormValidationErrors {
  title?: string;
  passingScore?: string;
  timeLimit?: string;
  questions?: string;
  byQuestionId: Record<string, QuizQuestionValidationError>;
}

let nextLocalDraftSeq = 0;

function createLocalDraftId(prefix: string): string {
  nextLocalDraftSeq += 1;
  return `${prefix}-${nextLocalDraftSeq}`;
}

/**
 * Creates a blank 4-option single-choice MCQ question draft.
 */
export function createMcqQuestionDraft(): QuizQuestionDraft {
  return {
    localId: createLocalDraftId('q'),
    type: 'MCQ',
    prompt: '',
    image: null,
    options: Array.from({ length: 4 }, () => ({
      localId: createLocalDraftId('opt'),
      text: '',
      image: null,
      isCorrect: false,
    })),
  };
}

/**
 * Creates a True/False question draft with localized option labels and no pre-selected answer key.
 */
export function createTrueFalseQuestionDraft(
  copy: Pick<QuizOutlineCopy, 'trueOptionLabel' | 'falseOptionLabel'>,
): QuizQuestionDraft {
  return {
    localId: createLocalDraftId('q'),
    type: 'TRUE_FALSE',
    prompt: '',
    image: null,
    options: [
      {
        localId: createLocalDraftId('opt'),
        text: copy.trueOptionLabel,
        image: null,
        isCorrect: false,
      },
      {
        localId: createLocalDraftId('opt'),
        text: copy.falseOptionLabel,
        image: null,
        isCorrect: false,
      },
    ],
  };
}

/**
 * Creates a blank MCQ option draft.
 */
export function createMcqOptionDraft(): QuizOptionDraft {
  return {
    localId: createLocalDraftId('opt'),
    text: '',
    image: null,
    isCorrect: false,
  };
}

/**
 * Creates a fresh Quiz editor draft with default platform settings and one starter MCQ question.
 */
export function createInitialQuizFormDraft(): QuizFormDraft {
  return {
    title: '',
    passingScoreInput: String(DEFAULT_QUIZ_PASSING_SCORE_PERCENT),
    timeLimitInput: '',
    shuffleQuestions: false,
    shuffleOptions: false,
    questions: [createMcqQuestionDraft()],
  };
}

/**
 * Hydrates an editable Quiz draft from a saved Lecture Item and full Quiz detail.
 */
export function createQuizFormDraftFromDetail(
  item: CourseLectureItem,
  quiz: LectureQuizDetail,
): QuizFormDraft {
  return {
    title: item.title,
    passingScoreInput: String(quiz.passingScorePercent),
    timeLimitInput:
      quiz.timeLimitMinutes === null ? '' : String(quiz.timeLimitMinutes),
    shuffleQuestions: quiz.shuffleQuestions,
    shuffleOptions: quiz.shuffleOptions,
    questions: quiz.questions.map((question) => ({
      localId: createLocalDraftId('q'),
      type: question.type,
      prompt: question.prompt,
      image: question.image,
      options: question.options.map((option) => ({
        localId: createLocalDraftId('opt'),
        text: option.text,
        image: option.image,
        isCorrect: option.isCorrect,
      })),
    })),
  };
}

/**
 * Converts a question draft when switching between `MCQ` and `TRUE_FALSE`, preserving the prompt and question image.
 */
export function switchQuestionDraftType(
  question: QuizQuestionDraft,
  nextType: QuizQuestionType,
  copy: Pick<QuizOutlineCopy, 'trueOptionLabel' | 'falseOptionLabel'>,
): QuizQuestionDraft {
  if (question.type === nextType) {
    return question;
  }
  if (nextType === 'TRUE_FALSE') {
    const tf = createTrueFalseQuestionDraft(copy);
    return {
      ...tf,
      localId: question.localId,
      prompt: question.prompt,
      image: question.image,
    };
  }
  const mcq = createMcqQuestionDraft();
  return {
    ...mcq,
    localId: question.localId,
    prompt: question.prompt,
    image: question.image,
  };
}

const ALLOWED_QUIZ_IMAGE_MIME_SET = new Set<string>(
  QUIZ_IMAGE_ALLOWED_MIME_TYPES,
);

/**
 * Resolves a supported Quiz image MIME type (`image/jpeg`, `image/png`, `image/webp`)
 * from `file.type` or, when omitted by the browser, from the filename extension.
 */
export function resolveSelectedQuizImageMimeType(
  file: Pick<File, 'name' | 'type'>,
): QuizImageAllowedMimeType | null {
  const rawType = file.type.trim().toLowerCase();
  if (rawType.length > 0) {
    const normalized = rawType === 'image/jpg' ? 'image/jpeg' : rawType;
    return ALLOWED_QUIZ_IMAGE_MIME_SET.has(normalized)
      ? (normalized as QuizImageAllowedMimeType)
      : null;
  }
  const lowerName = file.name.trim().toLowerCase();
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  if (lowerName.endsWith('.png')) {
    return 'image/png';
  }
  if (lowerName.endsWith('.webp')) {
    return 'image/webp';
  }
  return null;
}

/**
 * Validates that a browser-selected Quiz image file is non-empty, within 5 MiB,
 * and uses JPG, PNG, or WEBP.
 */
export function validateSelectedQuizImageFile(
  file: File,
  copy: QuizOutlineCopy,
):
  | { ok: true; mimeType: QuizImageAllowedMimeType; fileSizeBytes: number }
  | { ok: false; error: string } {
  if (file.size <= 0) {
    return { ok: false, error: copy.errors.emptyImageFile };
  }
  if (file.size > MAX_QUIZ_IMAGE_FILE_SIZE_BYTES) {
    return { ok: false, error: copy.errors.imageFileTooLarge };
  }
  const mimeType = resolveSelectedQuizImageMimeType(file);
  if (!mimeType) {
    return { ok: false, error: copy.errors.unsupportedImageMimeType };
  }
  return { ok: true, mimeType, fileSizeBytes: file.size };
}

function getOrCreateQuestionError(
  errors: QuizFormValidationErrors,
  questionLocalId: string,
): QuizQuestionValidationError {
  const existing = errors.byQuestionId[questionLocalId];
  if (existing) {
    return existing;
  }
  const created: QuizQuestionValidationError = { optionTexts: {} };
  errors.byQuestionId[questionLocalId] = created;
  return created;
}

function resolveOptionsGroupError(
  question: QuizQuestionDraft,
  copy: QuizOutlineCopy,
): string {
  if (
    question.type === 'MCQ' &&
    (question.options.length < MIN_MCQ_OPTIONS ||
      question.options.length > MAX_MCQ_OPTIONS)
  ) {
    return copy.errors.mcqOptionsCount;
  }
  if (
    question.type === 'TRUE_FALSE' &&
    question.options.length !== TRUE_FALSE_OPTIONS_COUNT
  ) {
    return copy.errors.trueFalseOptionsCount;
  }
  return copy.errors.answerKeyRequired;
}

/**
 * Validates all Quiz settings, questions, options, and single-correct-answer keys
 * against the shared `saveLectureQuizItemInputSchema` and maps issues to localized UI copy.
 */
export function validateQuizFormDraft(
  draft: QuizFormDraft,
  copy: QuizOutlineCopy,
):
  | { ok: true; data: SaveLectureQuizItemInput }
  | { ok: false; errors: QuizFormValidationErrors } {
  const passingInt = parseQuizIntegerInput(draft.passingScoreInput);
  const timeLimitTrimmed = draft.timeLimitInput.trim();
  const timeLimitInt =
    timeLimitTrimmed.length === 0
      ? null
      : parseQuizIntegerInput(timeLimitTrimmed);

  const parsed = saveLectureQuizItemInputSchema.safeParse({
    title: draft.title,
    passingScorePercent: passingInt ?? Number.NaN,
    timeLimitMinutes:
      timeLimitTrimmed.length === 0 ? null : (timeLimitInt ?? Number.NaN),
    shuffleQuestions: draft.shuffleQuestions,
    shuffleOptions: draft.shuffleOptions,
    questions: draft.questions.map((question) => ({
      type: question.type,
      prompt: question.prompt,
      ...(question.image ? { imageId: question.image.id } : {}),
      options: question.options.map((option) => ({
        text: option.text,
        ...(option.image ? { imageId: option.image.id } : {}),
        isCorrect: option.isCorrect,
      })),
    })),
  });

  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }

  const errors: QuizFormValidationErrors = {
    byQuestionId: {},
  };

  for (const issue of parsed.error.issues) {
    const [root, questionIndex, questionField, optionIndex] = issue.path;
    if (root === 'title') {
      errors.title ??= copy.errors.titleRequired;
    } else if (root === 'passingScorePercent') {
      errors.passingScore ??= copy.errors.invalidPassingScore;
    } else if (root === 'timeLimitMinutes') {
      errors.timeLimit ??= copy.errors.invalidTimeLimit;
    } else if (root === 'questions' && typeof questionIndex !== 'number') {
      errors.questions ??= copy.errors.questionsRequired;
    } else if (root === 'questions' && typeof questionIndex === 'number') {
      const question = draft.questions[questionIndex];
      if (!question) {
        continue;
      }
      const qError = getOrCreateQuestionError(errors, question.localId);
      if (questionField === 'prompt') {
        qError.prompt ??= copy.errors.promptRequired;
      } else if (
        questionField === 'options' &&
        typeof optionIndex === 'number'
      ) {
        const option = question.options[optionIndex];
        if (option) {
          qError.optionTexts[option.localId] ??= copy.errors.optionTextRequired;
        }
      } else if (questionField === 'options') {
        qError.options ??= resolveOptionsGroupError(question, copy);
      }
    }
  }

  return { ok: false, errors };
}

function mapQuizValidationFieldErrors(
  fieldErrors: Record<string, string>,
  copy: QuizOutlineCopy,
): string {
  const keys = Object.keys(fieldErrors);
  if (keys.includes('title')) {
    return copy.errors.titleRequired;
  }
  if (keys.includes('passingScorePercent')) {
    return copy.errors.invalidPassingScore;
  }
  if (keys.includes('timeLimitMinutes')) {
    return copy.errors.invalidTimeLimit;
  }
  if (keys.includes('questions')) {
    return copy.errors.questionsRequired;
  }
  if (keys.some((key) => /^questions\.\d+\.prompt$/.test(key))) {
    return copy.errors.promptRequired;
  }
  if (keys.some((key) => /^questions\.\d+\.options\.\d+\.text$/.test(key))) {
    return copy.errors.optionTextRequired;
  }
  if (keys.some((key) => /^questions\.\d+\.options$/.test(key))) {
    return copy.errors.answerKeyRequired;
  }
  if (keys.some((key) => /\.imageId$/.test(key))) {
    return copy.errors.imageNotReady;
  }
  return copy.errors.actionFailed;
}

/**
 * Maps a failed Lecture Quiz API call to localized `src/i18n` copy without exposing raw backend strings.
 */
export function mapLectureQuizApiError(
  result: {
    status: number;
    code?: string;
    fieldErrors?: Record<string, string>;
  },
  copy: QuizOutlineCopy,
): string {
  switch (result.code) {
    case COURSE_ERROR_CODES.COURSE_NOT_EDITABLE:
      return copy.errors.notEditable;
    case LECTURE_ITEM_ERROR_CODES.LECTURE_ITEM_NOT_FOUND:
    case COURSE_ERROR_CODES.COURSE_NOT_FOUND:
      return copy.errors.notFound;
    case QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_NOT_READY:
    case QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_NOT_FOUND:
      return copy.errors.imageNotReady;
    case QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_UPLOAD_INCOMPLETE:
      return copy.errors.imageUploadIncomplete;
    case QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_INVALID_UPLOADED_FILE:
      return copy.errors.imageInvalidUploadedFile;
    case QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_FILE_TOO_LARGE:
      return copy.errors.imageFileTooLarge;
    case QUIZ_IMAGE_ERROR_CODES.UNSUPPORTED_QUIZ_IMAGE_MIME_TYPE:
      return copy.errors.unsupportedImageMimeType;
    case QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_STORAGE_UNAVAILABLE:
    case LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_STORAGE_UNAVAILABLE:
      return copy.errors.imageStorageUnavailable;
    case QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_UPLOAD_NOT_ALLOWED:
      return copy.errors.actionFailed;
    case ONBOARDING_ERROR_CODES.VALIDATION_ERROR:
      return result.fieldErrors
        ? mapQuizValidationFieldErrors(result.fieldErrors, copy)
        : copy.errors.actionFailed;
    default:
      return result.status === 0
        ? copy.errors.networkError
        : copy.errors.actionFailed;
  }
}
