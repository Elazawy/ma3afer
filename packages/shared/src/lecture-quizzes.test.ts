import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QUIZ_PASSING_SCORE_PERCENT,
  LECTURE_ITEM_TYPES,
  MAX_MCQ_OPTIONS,
  MAX_QUIZ_IMAGE_FILE_NAME_LENGTH,
  MAX_QUIZ_IMAGE_FILE_SIZE_BYTES,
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
  QUIZ_IMAGE_ALLOWED_MIME_TYPES,
  QUIZ_IMAGE_ERROR_CODES,
  QUIZ_IMAGE_FILE_SIZE_ERROR_AR,
  QUIZ_IMAGE_MIME_TYPE_ERROR_AR,
  QUIZ_IMAGE_STATUSES,
  QUIZ_MCQ_OPTIONS_COUNT_ERROR_AR,
  QUIZ_OPTION_TEXT_ERROR_AR,
  QUIZ_PASSING_SCORE_ERROR_AR,
  QUIZ_QUESTION_PROMPT_ERROR_AR,
  QUIZ_QUESTION_TYPES,
  QUIZ_QUESTIONS_REQUIRED_ERROR_AR,
  QUIZ_TIME_LIMIT_ERROR_AR,
  QUIZ_TRUE_FALSE_OPTIONS_COUNT_ERROR_AR,
  TRUE_FALSE_OPTIONS_COUNT,
  courseLectureItemSchema,
  createLectureQuizImageUploadInputSchema,
  lectureQuizDetailSchema,
  lectureQuizImageCompleteResponseSchema,
  lectureQuizImageFailResponseSchema,
  lectureQuizImageUploadResponseSchema,
  lectureQuizSummarySchema,
  parseQuizIntegerInput,
  quizImageUploadAttemptInputSchema,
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
const IMAGE_ID_1 = '11000000-0000-4000-8000-000000000001';
const IMAGE_ID_2 = '11000000-0000-4000-8000-000000000002';
const ATTEMPT_ID_1 = '22000000-0000-4000-8000-000000000001';
const VALID_CHECKSUM = 'MV1Cm3cUzttq0ErDEkAUUldpJjBFfzyIJTxb7OrHYCc=';
const NOW = '2026-12-15T10:00:00.000Z';
const EXPIRES_AT = '2026-12-15T10:05:00.000Z';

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
      image: null,
      sortOrder: 1,
      options: [
        {
          id: OPTION_ID_1,
          text: 'الأمبير',
          image: null,
          isCorrect: true,
          sortOrder: 1,
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: OPTION_ID_2,
          text: 'الفولت',
          image: null,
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
      image: null,
      sortOrder: 2,
      options: [
        {
          id: OPTION_ID_3,
          text: 'صح',
          image: null,
          isCorrect: true,
          sortOrder: 1,
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: OPTION_ID_4,
          text: 'خطأ',
          image: null,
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

  it('validates Quiz image upload inputs, MIME allowlist, size limit, checksums, and response contracts', () => {
    expect(QUIZ_IMAGE_STATUSES).toEqual(['UPLOADING', 'READY', 'FAILED']);
    expect(QUIZ_IMAGE_ALLOWED_MIME_TYPES).toEqual([
      'image/jpeg',
      'image/png',
      'image/webp',
    ]);
    expect(MAX_QUIZ_IMAGE_FILE_NAME_LENGTH).toBe(255);
    expect(MAX_QUIZ_IMAGE_FILE_SIZE_BYTES).toBe(5 * 1024 * 1024);
    expect(QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_NOT_READY).toBe(
      'QUIZ_IMAGE_NOT_READY',
    );

    for (const mimeType of QUIZ_IMAGE_ALLOWED_MIME_TYPES) {
      expect(
        createLectureQuizImageUploadInputSchema.parse({
          fileName: 'circuit.png',
          mimeType,
          fileSizeBytes: 24_576,
          checksumSha256: VALID_CHECKSUM,
          clientUploadId: 'quiz-img-upload-01',
        }),
      ).toEqual({
        fileName: 'circuit.png',
        mimeType,
        fileSizeBytes: 24_576,
        checksumSha256: VALID_CHECKSUM,
        clientUploadId: 'quiz-img-upload-01',
      });
    }

    const svgRejected = createLectureQuizImageUploadInputSchema.safeParse({
      fileName: 'circuit.svg',
      mimeType: 'image/svg+xml',
      fileSizeBytes: 2048,
      checksumSha256: VALID_CHECKSUM,
    });
    expect(svgRejected.success).toBe(false);
    if (!svgRejected.success) {
      expect(svgRejected.error.issues[0]?.message).toBe(
        QUIZ_IMAGE_MIME_TYPE_ERROR_AR,
      );
    }

    const oversized = createLectureQuizImageUploadInputSchema.safeParse({
      fileName: 'huge.png',
      mimeType: 'image/png',
      fileSizeBytes: MAX_QUIZ_IMAGE_FILE_SIZE_BYTES + 1,
      checksumSha256: VALID_CHECKSUM,
    });
    expect(oversized.success).toBe(false);
    if (!oversized.success) {
      expect(oversized.error.issues[0]?.message).toBe(
        QUIZ_IMAGE_FILE_SIZE_ERROR_AR,
      );
    }

    expect(
      createLectureQuizImageUploadInputSchema.safeParse({
        fileName: 'bad-hash.png',
        mimeType: 'image/png',
        fileSizeBytes: 1024,
        checksumSha256: 'not-base64-sha256',
      }).success,
    ).toBe(false);

    expect(
      quizImageUploadAttemptInputSchema.parse({ attemptId: ATTEMPT_ID_1 }),
    ).toEqual({ attemptId: ATTEMPT_ID_1 });

    const summary = {
      id: IMAGE_ID_1,
      status: 'UPLOADING' as const,
      fileName: 'circuit.png',
      mimeType: 'image/png' as const,
      fileSizeBytes: 24_576,
      uploadedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
    };
    const asset = {
      id: IMAGE_ID_1,
      fileName: 'circuit.png',
      mimeType: 'image/png' as const,
      fileSizeBytes: 24_576,
      url: 'https://cdn.mo3afer.test/courses/1/lectures/2/quiz-images/a.png?token=HS256-abc&expires=1797250000',
      urlExpiresAt: EXPIRES_AT,
      uploadedAt: NOW,
    };

    expect(
      lectureQuizImageUploadResponseSchema.parse({
        attemptId: ATTEMPT_ID_1,
        image: summary,
        upload: {
          provider: 'BUNNY_STORAGE',
          method: 'PUT',
          uploadUrl:
            'https://de-s3.storage.bunnycdn.test/zone/courses/1/lectures/2/quiz-images/a.png?X-Amz-Signature=deadbeef',
          headers: {
            'Content-Type': 'image/png',
            'x-amz-checksum-sha256': VALID_CHECKSUM,
          },
          maxSizeBytes: MAX_QUIZ_IMAGE_FILE_SIZE_BYTES,
          expiresAt: EXPIRES_AT,
        },
      }).attemptId,
    ).toBe(ATTEMPT_ID_1);

    expect(
      lectureQuizImageCompleteResponseSchema.parse({ image: asset }).image.id,
    ).toBe(IMAGE_ID_1);

    expect(
      lectureQuizImageFailResponseSchema.parse({
        image: { ...summary, status: 'FAILED' },
      }).image.status,
    ).toBe('FAILED');
  });

  it('supports optional imageId on questions/options, image-only MCQ options, and verbatim LaTeX preservation', () => {
    const parsed = saveLectureQuizItemInputSchema.parse({
      title: 'اختبار الفيزياء بالمعادلات',
      passingScorePercent: 50,
      timeLimitMinutes: 20,
      shuffleQuestions: false,
      shuffleOptions: false,
      questions: [
        {
          type: 'MCQ',
          prompt:
            '  احسب شدة التيار من العلاقة $I = \\frac{V}{R}$ ثم ادرس الرسم:\n$$\\int_0^1 x^2\\,dx = \\frac{1}{3}$$  ',
          imageId: IMAGE_ID_1,
          options: [
            {
              text: '   ',
              imageId: IMAGE_ID_2,
              isCorrect: true,
            },
            {
              text: '  \\(\\vec{F} = m\\vec{a}\\)  ',
              imageId: null,
              isCorrect: false,
            },
          ],
        },
      ],
    });

    expect(parsed.questions[0]?.prompt).toBe(
      'احسب شدة التيار من العلاقة $I = \\frac{V}{R}$ ثم ادرس الرسم:\n$$\\int_0^1 x^2\\,dx = \\frac{1}{3}$$',
    );
    expect(parsed.questions[0]?.imageId).toBe(IMAGE_ID_1);
    expect(parsed.questions[0]?.options[0]).toEqual({
      text: '',
      imageId: IMAGE_ID_2,
      isCorrect: true,
    });
    expect(parsed.questions[0]?.options[1]).toEqual({
      text: '\\(\\vec{F} = m\\vec{a}\\)',
      imageId: null,
      isCorrect: false,
    });

    // Imageless MCQ option still requires non-empty text
    const imagelessBlankOption = saveLectureQuizItemInputSchema.safeParse({
      title: 'اختبار',
      passingScorePercent: 50,
      timeLimitMinutes: null,
      shuffleQuestions: false,
      shuffleOptions: false,
      questions: [
        {
          type: 'MCQ',
          prompt: 'اختر الشكل الصحيح',
          options: [
            { text: '   ', isCorrect: true },
            { text: 'الشكل ب', isCorrect: false },
          ],
        },
      ],
    });
    expect(imagelessBlankOption.success).toBe(false);
    if (!imagelessBlankOption.success) {
      expect(imagelessBlankOption.error.issues[0]?.path).toEqual([
        'questions',
        0,
        'options',
        0,
        'text',
      ]);
      expect(imagelessBlankOption.error.issues[0]?.message).toBe(
        QUIZ_OPTION_TEXT_ERROR_AR,
      );
    }

    // TRUE_FALSE option cannot be empty even if an imageId is attached
    const tfBlankOption = saveLectureQuizItemInputSchema.safeParse({
      title: 'اختبار',
      passingScorePercent: 50,
      timeLimitMinutes: null,
      shuffleQuestions: false,
      shuffleOptions: false,
      questions: [
        {
          type: 'TRUE_FALSE',
          prompt: 'السؤال الأول',
          options: [
            { text: '', imageId: IMAGE_ID_2, isCorrect: true },
            { text: 'خطأ', isCorrect: false },
          ],
        },
      ],
    });
    expect(tfBlankOption.success).toBe(false);

    // Detail schema accepts populated question & option images and image-only MCQ option
    const detailWithImages = lectureQuizDetailSchema.parse({
      ...BASE_QUIZ_SUMMARY,
      questionCount: 1,
      questions: [
        {
          id: QUESTION_ID_1,
          type: 'MCQ',
          prompt: 'احسب القيمة من الشكل $\\Delta V = IR$',
          image: {
            id: IMAGE_ID_1,
            fileName: 'q-diagram.png',
            mimeType: 'image/png',
            fileSizeBytes: 12_345,
            url: 'https://cdn.mo3afer.test/courses/1/lectures/2/quiz-images/q.png?token=HS256-q&expires=1797250000',
            urlExpiresAt: EXPIRES_AT,
            uploadedAt: NOW,
          },
          sortOrder: 1,
          options: [
            {
              id: OPTION_ID_1,
              text: '',
              image: {
                id: IMAGE_ID_2,
                fileName: 'opt-graph.webp',
                mimeType: 'image/webp',
                fileSizeBytes: 9_876,
                url: 'https://cdn.mo3afer.test/courses/1/lectures/2/quiz-images/o.webp?token=HS256-o&expires=1797250000',
                urlExpiresAt: EXPIRES_AT,
                uploadedAt: NOW,
              },
              isCorrect: true,
              sortOrder: 1,
              createdAt: NOW,
              updatedAt: NOW,
            },
            {
              id: OPTION_ID_2,
              text: '$2\\Omega$',
              image: null,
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
    });
    expect(detailWithImages.questions[0]?.image?.id).toBe(IMAGE_ID_1);
    expect(detailWithImages.questions[0]?.options[0]?.image?.id).toBe(
      IMAGE_ID_2,
    );
  });
});
