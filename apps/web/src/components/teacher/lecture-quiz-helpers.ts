import {
  COURSE_ERROR_CODES,
  DEFAULT_QUIZ_PASSING_SCORE_PERCENT,
  LECTURE_ITEM_ERROR_CODES,
  MAX_MCQ_OPTIONS,
  MIN_MCQ_OPTIONS,
  ONBOARDING_ERROR_CODES,
  TRUE_FALSE_OPTIONS_COUNT,
  parseQuizIntegerInput,
  saveLectureQuizItemInputSchema,
  type CourseLectureItem,
  type LectureQuizDetail,
  type QuizQuestionType,
  type SaveLectureQuizItemInput,
} from '@ma3afer/shared';
import type { CourseOutlineCopy } from './course-outline-helpers';

export type QuizOutlineCopy = CourseOutlineCopy['quizzes'];

export interface QuizOptionDraft {
  localId: string;
  text: string;
  isCorrect: boolean;
}

export interface QuizQuestionDraft {
  localId: string;
  type: QuizQuestionType;
  prompt: string;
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
    options: Array.from({ length: 4 }, () => ({
      localId: createLocalDraftId('opt'),
      text: '',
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
    options: [
      {
        localId: createLocalDraftId('opt'),
        text: copy.trueOptionLabel,
        isCorrect: false,
      },
      {
        localId: createLocalDraftId('opt'),
        text: copy.falseOptionLabel,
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
      options: question.options.map((option) => ({
        localId: createLocalDraftId('opt'),
        text: option.text,
        isCorrect: option.isCorrect,
      })),
    })),
  };
}

/**
 * Converts a question draft when switching between `MCQ` and `TRUE_FALSE`, preserving the prompt.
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
    };
  }
  const mcq = createMcqQuestionDraft();
  return {
    ...mcq,
    localId: question.localId,
    prompt: question.prompt,
  };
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
      options: question.options.map((option) => ({
        text: option.text,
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
