import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QUIZ_PASSING_SCORE_PERCENT,
  LECTURE_ITEM_TYPES,
  MAX_MCQ_OPTIONS,
  MAX_QUIZ_OPTION_TEXT_LENGTH,
  MAX_QUIZ_PASSING_SCORE_PERCENT,
  MAX_QUIZ_QUESTION_PROMPT_LENGTH,
  MAX_QUIZ_QUESTIONS,
  MAX_QUIZ_TIME_LIMIT_MINUTES,
  MIN_MCQ_OPTIONS,
  MIN_QUIZ_OPTION_TEXT_LENGTH,
  MIN_QUIZ_PASSING_SCORE_PERCENT,
  MIN_QUIZ_QUESTION_PROMPT_LENGTH,
  MIN_QUIZ_QUESTIONS,
  MIN_QUIZ_TIME_LIMIT_MINUTES,
  QUIZ_ANSWER_KEY_ERROR_AR,
  QUIZ_MCQ_OPTIONS_COUNT_ERROR_AR,
  QUIZ_PASSING_SCORE_ERROR_AR,
  QUIZ_QUESTION_PROMPT_ERROR_AR,
  QUIZ_QUESTION_TYPES,
  QUIZ_QUESTIONS_REQUIRED_ERROR_AR,
  QUIZ_TIME_LIMIT_ERROR_AR,
  QUIZ_TRUE_FALSE_OPTIONS_COUNT_ERROR_AR,
  TRUE_FALSE_OPTIONS_COUNT,
  courseLectureItemSchema,
  lectureQuizDetailSchema,
  lectureQuizSummarySchema,
  parseQuizIntegerInput,
  saveLectureQuizItemInputSchema,
  teacherLectureQuizDetailResponseSchema,
  teacherLectureQuizMutationResponseSchema,
} from './index.js';

const LECTURE_ID = '90000000-0000-4000-8000-000000000001';
const ITEM_ID_1 = 'a0000000-0000-4000-8000-000000000021';
const QUIZ_ID_1 = 'd0000000-0000-4000-8000-000000000001';
const QUESTION_ID_1 = 'e0000000-0000-4000-8000-000000000001';
const QUESTION_ID_2 = 'e0000000-0000-4000-8000-000000000002';
const OPTION_ID_1 = 'f0000000-0000-4000-8000-000000000001';
const OPTION_ID_2 = 'f0000000-0000-4000-8000-000000000002';
const OPTION_ID_3 = 'f0000000-0000-4000-8000-000000000003';
const OPTION_ID_4 = 'f0000000-0000-4000-8000-000000000004';
const NOW = '2026-12-15T10:00:00.000Z';

const BASE_QUIZ_SUMMARY = {
  id: QUIZ_ID_1,
  passingScorePercent: 60,
  timeLimitMinutes: 20,
  shuffleQuestions: true,
  shuffleOptions: false,
  questionCount: 2,
  createdAt: NOW,
  updatedAt: NOW,
};

const BASE_QUIZ_DETAIL = {
  ...BASE_QUIZ_SUMMARY,
  questions: [
    {
      id: QUESTION_ID_1,
      type: 'MCQ' as const,
      prompt: 'ما وحدة قياس شدة التيار الكهربي؟\nاختر إجابة واحدة.',
      sortOrder: 1,
      options: [
        {
          id: OPTION_ID_1,
          text: 'الأمبير',
          isCorrect: true,
          sortOrder: 1,
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: OPTION_ID_2,
          text: 'الفولت',
          isCorrect: false,
          sortOrder: 2,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ],
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: QUESTION_ID_2,
      type: 'TRUE_FALSE' as const,
      prompt: 'تقاس المقاومة الكهربية بوحدة الأوم.',
      sortOrder: 2,
      options: [
        {
          id: OPTION_ID_3,
          text: 'صح',
          isCorrect: true,
          sortOrder: 1,
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: OPTION_ID_4,
          text: 'خطأ',
          isCorrect: false,
          sortOrder: 2,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ],
      createdAt: NOW,
      updatedAt: NOW,
    },
  ],
};

describe('Lecture Quiz domain contracts & validation schemas', () => {
  it('exposes canonical constants, item types, and integer parser with Arabic-Indic digit support', () => {
    expect(LECTURE_ITEM_TYPES).toEqual(['VIDEO', 'ATTACHMENT', 'QUIZ']);
    expect(QUIZ_QUESTION_TYPES).toEqual(['MCQ', 'TRUE_FALSE']);
    expect(DEFAULT_QUIZ_PASSING_SCORE_PERCENT).toBe(50);
    expect(MIN_QUIZ_PASSING_SCORE_PERCENT).toBe(1);
    expect(MAX_QUIZ_PASSING_SCORE_PERCENT).toBe(100);
    expect(MIN_QUIZ_TIME_LIMIT_MINUTES).toBe(1);
    expect(MAX_QUIZ_TIME_LIMIT_MINUTES).toBe(300);
    expect(MIN_QUIZ_QUESTIONS).toBe(1);
    expect(MAX_QUIZ_QUESTIONS).toBe(100);
    expect(MIN_MCQ_OPTIONS).toBe(2);
    expect(MAX_MCQ_OPTIONS).toBe(6);
    expect(TRUE_FALSE_OPTIONS_COUNT).toBe(2);
    expect(MIN_QUIZ_QUESTION_PROMPT_LENGTH).toBe(1);
    expect(MAX_QUIZ_QUESTION_PROMPT_LENGTH).toBe(2000);
    expect(MIN_QUIZ_OPTION_TEXT_LENGTH).toBe(1);
    expect(MAX_QUIZ_OPTION_TEXT_LENGTH).toBe(500);

    expect(parseQuizIntegerInput('75')).toBe(75);
    expect(parseQuizIntegerInput(' ٦٠ ')).toBe(60);
    expect(parseQuizIntegerInput('۱۲۰')).toBe(120);
    expect(parseQuizIntegerInput('')).toBeNull();
    expect(parseQuizIntegerInput('50.5')).toBeNull();
    expect(parseQuizIntegerInput('-10')).toBeNull();
    expect(parseQuizIntegerInput('abc')).toBeNull();
  });

  it('validates saveLectureQuizItemInputSchema for MCQ and TRUE_FALSE questions and preserves multi-line prompts', () => {
    const parsed = saveLectureQuizItemInputSchema.parse({
      title: '  اختبار   الفصل   الأول  ',
      passingScorePercent: 60,
      timeLimitMinutes: null,
      shuffleQuestions: false,
      shuffleOptions: true,
      questions: [
        {
          type: 'MCQ',
          prompt: '  السؤال الأول:\nاحسب قيمة المقاومة المكافئة.  ',
          options: [
            { text: '  2 أوم  ', isCorrect: false },
            { text: '  4 أوم  ', isCorrect: true },
            { text: '6 أوم', isCorrect: false },
          ],
        },
        {
          type: 'TRUE_FALSE',
          prompt: '  تزداد المقاومة بزيادة طول السلك.  ',
          options: [
            { text: 'صح', isCorrect: true },
            { text: 'خطأ', isCorrect: false },
          ],
        },
      ],
    });

    expect(parsed).toEqual({
      title: 'اختبار الفصل الأول',
      passingScorePercent: 60,
      timeLimitMinutes: null,
      shuffleQuestions: false,
      shuffleOptions: true,
      questions: [
        {
          type: 'MCQ',
          prompt: 'السؤال الأول:\nاحسب قيمة المقاومة المكافئة.',
          options: [
            { text: '2 أوم', isCorrect: false },
            { text: '4 أوم', isCorrect: true },
            { text: '6 أوم', isCorrect: false },
          ],
        },
        {
          type: 'TRUE_FALSE',
          prompt: 'تزداد المقاومة بزيادة طول السلك.',
          options: [
            { text: 'صح', isCorrect: true },
            { text: 'خطأ', isCorrect: false },
          ],
        },
      ],
    });
  });

  it('rejects invalid answer keys, option counts, settings, and empty question lists', () => {
    const baseValid = {
      title: 'اختبار قصير',
      passingScorePercent: 50,
      timeLimitMinutes: 15,
      shuffleQuestions: true,
      shuffleOptions: true,
    };

    // MCQ with 0 correct answers
    const mcqNoCorrect = saveLectureQuizItemInputSchema.safeParse({
      ...baseValid,
      questions: [
        {
          type: 'MCQ',
          prompt: 'سؤال',
          options: [
            { text: 'أ', isCorrect: false },
            { text: 'ب', isCorrect: false },
          ],
        },
      ],
    });
    expect(mcqNoCorrect.success).toBe(false);
    if (!mcqNoCorrect.success) {
      expect(mcqNoCorrect.error.issues[0]?.message).toBe(
        QUIZ_ANSWER_KEY_ERROR_AR,
      );
    }

    // MCQ with 2 correct answers
    const mcqMultipleCorrect = saveLectureQuizItemInputSchema.safeParse({
      ...baseValid,
      questions: [
        {
          type: 'MCQ',
          prompt: 'سؤال',
          options: [
            { text: 'أ', isCorrect: true },
            { text: 'ب', isCorrect: true },
          ],
        },
      ],
    });
    expect(mcqMultipleCorrect.success).toBe(false);
    if (!mcqMultipleCorrect.success) {
      expect(mcqMultipleCorrect.error.issues[0]?.message).toBe(
        QUIZ_ANSWER_KEY_ERROR_AR,
      );
    }

    // TRUE_FALSE with 0 or 2 correct answers
    expect(
      saveLectureQuizItemInputSchema.safeParse({
        ...baseValid,
        questions: [
          {
            type: 'TRUE_FALSE',
            prompt: 'سؤال صح وخطأ',
            options: [
              { text: 'صح', isCorrect: false },
              { text: 'خطأ', isCorrect: false },
            ],
          },
        ],
      }).success,
    ).toBe(false);

    expect(
      saveLectureQuizItemInputSchema.safeParse({
        ...baseValid,
        questions: [
          {
            type: 'TRUE_FALSE',
            prompt: 'سؤال صح وخطأ',
            options: [
              { text: 'صح', isCorrect: true },
              { text: 'خطأ', isCorrect: true },
            ],
          },
        ],
      }).success,
    ).toBe(false);

    // MCQ option count bounds (<2 and >6)
    const mcqTooFew = saveLectureQuizItemInputSchema.safeParse({
      ...baseValid,
      questions: [
        {
          type: 'MCQ',
          prompt: 'سؤال',
          options: [{ text: 'أ', isCorrect: true }],
        },
      ],
    });
    expect(mcqTooFew.success).toBe(false);
    if (!mcqTooFew.success) {
      expect(mcqTooFew.error.issues[0]?.message).toBe(
        QUIZ_MCQ_OPTIONS_COUNT_ERROR_AR,
      );
    }

    const mcqTooMany = saveLectureQuizItemInputSchema.safeParse({
      ...baseValid,
      questions: [
        {
          type: 'MCQ',
          prompt: 'سؤال',
          options: Array.from({ length: 7 }, (_, i) => ({
            text: `خيار ${i + 1}`,
            isCorrect: i === 0,
          })),
        },
      ],
    });
    expect(mcqTooMany.success).toBe(false);

    // TRUE_FALSE with 3 options
    const tfWrongCount = saveLectureQuizItemInputSchema.safeParse({
      ...baseValid,
      questions: [
        {
          type: 'TRUE_FALSE',
          prompt: 'سؤال',
          options: [
            { text: 'صح', isCorrect: true },
            { text: 'خطأ', isCorrect: false },
            { text: 'غير ذلك', isCorrect: false },
          ],
        },
      ],
    });
    expect(tfWrongCount.success).toBe(false);
    if (!tfWrongCount.success) {
      expect(tfWrongCount.error.issues[0]?.message).toBe(
        QUIZ_TRUE_FALSE_OPTIONS_COUNT_ERROR_AR,
      );
    }

    // Empty questions array
    const emptyQuestions = saveLectureQuizItemInputSchema.safeParse({
      ...baseValid,
      questions: [],
    });
    expect(emptyQuestions.success).toBe(false);
    if (!emptyQuestions.success) {
      expect(emptyQuestions.error.issues[0]?.message).toBe(
        QUIZ_QUESTIONS_REQUIRED_ERROR_AR,
      );
    }

    // Invalid passingScorePercent & timeLimitMinutes
    for (const badScore of [0, 101, 50.5, -5]) {
      const res = saveLectureQuizItemInputSchema.safeParse({
        ...baseValid,
        passingScorePercent: badScore,
        questions: [
          {
            type: 'TRUE_FALSE',
            prompt: 'سؤال',
            options: [
              { text: 'صح', isCorrect: true },
              { text: 'خطأ', isCorrect: false },
            ],
          },
        ],
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0]?.message).toBe(QUIZ_PASSING_SCORE_ERROR_AR);
      }
    }

    for (const badLimit of [0, -1, 301, 15.5]) {
      const res = saveLectureQuizItemInputSchema.safeParse({
        ...baseValid,
        timeLimitMinutes: badLimit,
        questions: [
          {
            type: 'TRUE_FALSE',
            prompt: 'سؤال',
            options: [
              { text: 'صح', isCorrect: true },
              { text: 'خطأ', isCorrect: false },
            ],
          },
        ],
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0]?.message).toBe(QUIZ_TIME_LIMIT_ERROR_AR);
      }
    }

    // Empty prompt
    const badPrompt = saveLectureQuizItemInputSchema.safeParse({
      ...baseValid,
      questions: [
        {
          type: 'TRUE_FALSE',
          prompt: '   ',
          options: [
            { text: 'صح', isCorrect: true },
            { text: 'خطأ', isCorrect: false },
          ],
        },
      ],
    });
    expect(badPrompt.success).toBe(false);
    if (!badPrompt.success) {
      expect(badPrompt.error.issues[0]?.message).toBe(
        QUIZ_QUESTION_PROMPT_ERROR_AR,
      );
    }
  });

  it('validates Quiz summary, detail, CourseLectureItem mutual exclusion, and API response contracts', () => {
    expect(lectureQuizSummarySchema.parse(BASE_QUIZ_SUMMARY)).toEqual(
      BASE_QUIZ_SUMMARY,
    );
    expect(lectureQuizDetailSchema.parse(BASE_QUIZ_DETAIL)).toEqual(
      BASE_QUIZ_DETAIL,
    );

    // questionCount mismatch rejected
    expect(
      lectureQuizDetailSchema.safeParse({
        ...BASE_QUIZ_DETAIL,
        questionCount: 5,
      }).success,
    ).toBe(false);

    const quizItem = {
      id: ITEM_ID_1,
      lectureId: LECTURE_ID,
      type: 'QUIZ' as const,
      title: 'اختبار الفصل الأول',
      sortOrder: 1,
      video: null,
      attachment: null,
      quiz: BASE_QUIZ_SUMMARY,
      createdAt: NOW,
      updatedAt: NOW,
    };

    expect(courseLectureItemSchema.parse(quizItem)).toEqual(quizItem);

    // QUIZ item cannot omit quiz payload
    expect(
      courseLectureItemSchema.safeParse({
        ...quizItem,
        quiz: null,
      }).success,
    ).toBe(false);

    expect(
      teacherLectureQuizDetailResponseSchema.parse({
        item: quizItem,
        quiz: BASE_QUIZ_DETAIL,
      }),
    ).toEqual({
      item: quizItem,
      quiz: BASE_QUIZ_DETAIL,
    });

    expect(
      teacherLectureQuizMutationResponseSchema.parse({
        item: quizItem,
        quiz: BASE_QUIZ_DETAIL,
        sections: [],
      }),
    ).toEqual({
      item: quizItem,
      quiz: BASE_QUIZ_DETAIL,
      sections: [],
    });
  });
});
