import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CourseLecture,
  CourseLectureItem,
  CourseSection,
  CurrentUser,
  LectureQuizDetail,
  LectureQuizSummary,
  PermittedSubjectOfferingItem,
  TeacherCourse,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type {
  CourseOutlineMutationApiResult,
  TeacherCourseDetailFetchResult,
  TeacherLectureQuizDetailApiResult,
  TeacherLectureQuizMutationApiResult,
} from '@/lib/api/teacher-courses';
import { TeacherCourseEditorView } from './TeacherCourseEditorView';

const mockReplace = vi.fn();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();
const mockFetchTeacherCourse =
  vi.fn<(courseId: string) => Promise<TeacherCourseDetailFetchResult>>();
const mockReorderLectureItems =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      payload: unknown,
    ) => Promise<CourseOutlineMutationApiResult>
  >();
const mockCreateLectureQuizItem =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      payload: unknown,
    ) => Promise<TeacherLectureQuizMutationApiResult>
  >();
const mockGetTeacherLectureQuiz =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
    ) => Promise<TeacherLectureQuizDetailApiResult>
  >();
const mockUpdateLectureQuizItem =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
      payload: unknown,
    ) => Promise<TeacherLectureQuizMutationApiResult>
  >();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/teacher-courses', () => ({
  fetchTeacherCourse: (courseId: string) => mockFetchTeacherCourse(courseId),
  updateTeacherCourseDraft: vi.fn(),
  createCourseSection: vi.fn(),
  updateCourseSection: vi.fn(),
  reorderCourseSections: vi.fn(),
  createSectionLecture: vi.fn(),
  updateSectionLecture: vi.fn(),
  reorderSectionLectures: vi.fn(),
  createLectureVideoItem: vi.fn(),
  completeLectureVideoUpload: vi.fn(),
  failLectureVideoUpload: vi.fn(),
  retryLectureVideoUpload: vi.fn(),
  syncLectureVideoStatus: vi.fn(),
  authorizeTeacherVideoPlayback: vi.fn(),
  reorderLectureItems: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    payload: unknown,
  ) => mockReorderLectureItems(courseId, sectionId, lectureId, payload),
  createLectureAttachmentItem: vi.fn(),
  completeLectureAttachmentUpload: vi.fn(),
  failLectureAttachmentUpload: vi.fn(),
  retryLectureAttachmentUpload: vi.fn(),
  authorizeTeacherAttachmentAccess: vi.fn(),
  createLectureQuizItem: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    payload: unknown,
  ) => mockCreateLectureQuizItem(courseId, sectionId, lectureId, payload),
  getTeacherLectureQuiz: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
  ) => mockGetTeacherLectureQuiz(courseId, sectionId, lectureId, itemId),
  updateLectureQuizItem: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
    payload: unknown,
  ) =>
    mockUpdateLectureQuizItem(courseId, sectionId, lectureId, itemId, payload),
}));

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
const SECTION_ID = '80000000-0000-4000-8000-000000000001';
const LECTURE_ID = '90000000-0000-4000-8000-000000000001';
const QUIZ_ITEM_ID = 'a0000000-0000-4000-8000-000000000301';
const ATTACHMENT_ITEM_ID = 'a0000000-0000-4000-8000-000000000302';
const QUIZ_ID = 'd0000000-0000-4000-8000-000000000301';

const APPROVED_TEACHER: CurrentUser = {
  id: '550e8400-e29b-41d4-a716-446655440010',
  email: 'teacher@mo3afer.com',
  displayName: 'أستاذ حسن',
  avatarUrl: null,
  role: 'TEACHER',
  onboardingCompleted: true,
  teacherApplicationStatus: 'APPROVED',
};

const OFFERING: PermittedSubjectOfferingItem = {
  id: '40000000-0000-4000-8000-000000000001',
  subjectId: '30000000-0000-4000-8000-000000000001',
  gradeId: '10000000-0000-4000-8000-000000000003',
  trackId: '20000000-0000-4000-8000-000000000003',
  subject: {
    id: '30000000-0000-4000-8000-000000000001',
    slug: 'physics',
    nameAr: 'الفيزياء',
    sortOrder: 1,
  },
  grade: {
    id: '10000000-0000-4000-8000-000000000003',
    slug: 'secondary-3',
    nameAr: 'الصف الثالث الثانوي',
    sortOrder: 3,
  },
  track: {
    id: '20000000-0000-4000-8000-000000000003',
    slug: 'scientific-sciences',
    nameAr: 'علمي علوم',
    system: 'GENERAL_SECONDARY',
    sortOrder: 3,
  },
};

const DRAFT_COURSE: TeacherCourse = {
  id: COURSE_ID,
  title: 'فيزياء الكهربية — المسودة الأولى',
  description: 'شرح الفصل الأول بالتفصيل.',
  academicYear: '2026/2027',
  status: 'DRAFT',
  subjectOfferingId: OFFERING.id,
  subjectOffering: OFFERING,
  createdAt: '2026-12-15T09:00:00.000Z',
  updatedAt: '2026-12-15T09:00:00.000Z',
};

const BASE_QUIZ_SUMMARY: LectureQuizSummary = {
  id: QUIZ_ID,
  passingScorePercent: 65,
  timeLimitMinutes: 20,
  shuffleQuestions: true,
  shuffleOptions: false,
  questionCount: 2,
  createdAt: '2026-12-15T10:00:00.000Z',
  updatedAt: '2026-12-15T10:00:00.000Z',
};

const BASE_QUIZ_DETAIL: LectureQuizDetail = {
  ...BASE_QUIZ_SUMMARY,
  questions: [
    {
      id: 'e0000000-0000-4000-8000-000000000301',
      type: 'MCQ',
      prompt: 'ما وحدة قياس شدة التيار الكهربي؟',
      sortOrder: 1,
      options: [
        {
          id: 'f0000000-0000-4000-8000-000000000301',
          text: 'الفولت',
          isCorrect: false,
          sortOrder: 1,
          createdAt: '2026-12-15T10:00:00.000Z',
          updatedAt: '2026-12-15T10:00:00.000Z',
        },
        {
          id: 'f0000000-0000-4000-8000-000000000302',
          text: 'الأمبير',
          isCorrect: true,
          sortOrder: 2,
          createdAt: '2026-12-15T10:00:00.000Z',
          updatedAt: '2026-12-15T10:00:00.000Z',
        },
      ],
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
    },
    {
      id: 'e0000000-0000-4000-8000-000000000302',
      type: 'TRUE_FALSE',
      prompt: 'تقاس المقاومة الكهربية بوحدة الأوم.',
      sortOrder: 2,
      options: [
        {
          id: 'f0000000-0000-4000-8000-000000000303',
          text: 'صح',
          isCorrect: true,
          sortOrder: 1,
          createdAt: '2026-12-15T10:00:00.000Z',
          updatedAt: '2026-12-15T10:00:00.000Z',
        },
        {
          id: 'f0000000-0000-4000-8000-000000000304',
          text: 'خطأ',
          isCorrect: false,
          sortOrder: 2,
          createdAt: '2026-12-15T10:00:00.000Z',
          updatedAt: '2026-12-15T10:00:00.000Z',
        },
      ],
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
    },
  ],
};

function makeQuizItem(
  sortOrder = 1,
  summary = BASE_QUIZ_SUMMARY,
): CourseLectureItem {
  return {
    id: QUIZ_ITEM_ID,
    lectureId: LECTURE_ID,
    type: 'QUIZ',
    title: 'اختبار قانون أوم',
    sortOrder,
    video: null,
    attachment: null,
    quiz: summary,
    createdAt: '2026-12-15T10:00:00.000Z',
    updatedAt: '2026-12-15T10:00:00.000Z',
  };
}

function makeAttachmentItem(sortOrder = 1): CourseLectureItem {
  return {
    id: ATTACHMENT_ITEM_ID,
    lectureId: LECTURE_ID,
    type: 'ATTACHMENT',
    title: 'ملزمة قانون أوم',
    sortOrder,
    video: null,
    attachment: {
      id: 'c0000000-0000-4000-8000-000000000301',
      status: 'READY',
      fileName: 'ohm.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 2048,
      failureCode: null,
      uploadedAt: '2026-12-15T09:50:00.000Z',
      createdAt: '2026-12-15T09:50:00.000Z',
      updatedAt: '2026-12-15T09:50:00.000Z',
    },
    quiz: null,
    createdAt: '2026-12-15T09:50:00.000Z',
    updatedAt: '2026-12-15T09:50:00.000Z',
  };
}

function makeSections(items: CourseLectureItem[]): CourseSection[] {
  const lecture: CourseLecture = {
    id: LECTURE_ID,
    sectionId: SECTION_ID,
    title: 'المحاضرة الأولى: قانون أوم',
    isFree: true,
    pricePiasters: null,
    sortOrder: 1,
    items,
    createdAt: '2026-12-15T09:10:00.000Z',
    updatedAt: '2026-12-15T09:10:00.000Z',
  };
  return [
    {
      id: SECTION_ID,
      courseId: COURSE_ID,
      title: 'الوحدة الأولى: الكهربية',
      sortOrder: 1,
      lectures: [lecture],
      createdAt: '2026-12-15T09:05:00.000Z',
      updatedAt: '2026-12-15T09:10:00.000Z',
    },
  ];
}

describe('Quiz Lecture Item builder and Arabic RTL preview', () => {
  const messages = getMessages('ar');
  const copy = messages.teacherCourses.outline;
  const quizCopy = copy.quizzes;

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchCurrentSession.mockResolvedValue({
      state: 'authenticated',
      user: APPROVED_TEACHER,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('validates answer keys client-side and creates a Quiz with MCQ and TRUE_FALSE questions, passing score, time limit, and independent shuffle settings', async () => {
    const savedQuizItem = makeQuizItem(1);
    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: DRAFT_COURSE,
        permittedOfferings: [OFFERING],
        sections: makeSections([]),
        minLecturePricePiasters: 1000,
      },
    });
    mockCreateLectureQuizItem.mockResolvedValueOnce({
      ok: true,
      data: {
        item: savedQuizItem,
        quiz: BASE_QUIZ_DETAIL,
        sections: makeSections([savedQuizItem]),
      },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.heading,
    });

    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.videos.toggleItemsCta}: المحاضرة الأولى: قانون أوم`,
      }),
    );

    fireEvent.click(
      within(outlineSection).getByRole('button', { name: quizCopy.addQuizCta }),
    );

    const quizForm = within(outlineSection).getByRole('form', {
      name: quizCopy.addQuizHeading,
    });

    fireEvent.change(within(quizForm).getByLabelText(quizCopy.titleLabel), {
      target: { value: 'اختبار قانون أوم' },
    });
    fireEvent.change(
      within(quizForm).getByLabelText(quizCopy.passingScoreLabel),
      { target: { value: '65' } },
    );
    fireEvent.change(within(quizForm).getByLabelText(quizCopy.timeLimitLabel), {
      target: { value: '20' },
    });

    const shuffleQuestionsBox = within(quizForm).getByLabelText(
      quizCopy.shuffleQuestionsLabel,
    );
    const shuffleOptionsBox = within(quizForm).getByLabelText(
      quizCopy.shuffleOptionsLabel,
    );
    fireEvent.click(shuffleQuestionsBox);
    expect(shuffleQuestionsBox).toBeChecked();
    expect(shuffleOptionsBox).not.toBeChecked();

    // Fill question 1 (MCQ) without selecting any correct answer yet -> verify validation error blocks API call
    const q1Group = within(quizForm).getByRole('group', {
      name: `${quizCopy.questionNumberPrefix} 1`,
    });
    fireEvent.change(within(q1Group).getByLabelText(quizCopy.promptLabel), {
      target: { value: 'ما وحدة قياس شدة التيار الكهربي؟' },
    });
    // Default MCQ has 4 empty options; remove 2 options to have 2 options
    fireEvent.click(
      within(q1Group).getByRole('button', {
        name: `${quizCopy.removeOptionCta} 4`,
      }),
    );
    fireEvent.click(
      within(q1Group).getByRole('button', {
        name: `${quizCopy.removeOptionCta} 3`,
      }),
    );
    const opt1Input = within(q1Group).getByLabelText(
      `${quizCopy.optionTextLabel} 1`,
    );
    const opt2Input = within(q1Group).getByLabelText(
      `${quizCopy.optionTextLabel} 2`,
    );
    // Submitting while MCQ options are blank displays option error linked via aria-describedby
    fireEvent.click(
      within(quizForm).getByRole('button', { name: quizCopy.saveQuizCta }),
    );
    expect(opt1Input).toHaveAttribute('aria-invalid', 'true');
    expect(opt1Input).toHaveAccessibleDescription(
      quizCopy.errors.optionTextRequired,
    );
    expect(mockCreateLectureQuizItem).not.toHaveBeenCalled();

    fireEvent.change(opt1Input, { target: { value: 'الفولت' } });
    fireEvent.change(opt2Input, { target: { value: 'الأمبير' } });

    // Submit with valid option texts but no correct answer selected yet
    fireEvent.click(
      within(quizForm).getByRole('button', { name: quizCopy.saveQuizCta }),
    );
    expect(await within(quizForm).findByRole('alert')).toHaveTextContent(
      quizCopy.errors.answerKeyRequired,
    );
    expect(mockCreateLectureQuizItem).not.toHaveBeenCalled();

    // Now select correct option 2 on MCQ, and add a TRUE_FALSE question
    fireEvent.click(
      within(q1Group).getByLabelText(
        `${quizCopy.selectCorrectOptionLabel}: ${quizCopy.optionTextLabel} 2`,
      ),
    );
    fireEvent.click(
      within(quizForm).getByRole('button', {
        name: quizCopy.addTrueFalseQuestionCta,
      }),
    );

    const q2Group = within(quizForm).getByRole('group', {
      name: `${quizCopy.questionNumberPrefix} 2`,
    });
    fireEvent.change(within(q2Group).getByLabelText(quizCopy.promptLabel), {
      target: { value: 'تقاس المقاومة الكهربية بوحدة الأوم.' },
    });
    fireEvent.click(within(q2Group).getByLabelText(quizCopy.trueOptionLabel));

    fireEvent.click(
      within(quizForm).getByRole('button', { name: quizCopy.saveQuizCta }),
    );

    await waitFor(() => {
      expect(mockCreateLectureQuizItem).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID,
        {
          title: 'اختبار قانون أوم',
          passingScorePercent: 65,
          timeLimitMinutes: 20,
          shuffleQuestions: true,
          shuffleOptions: false,
          questions: [
            {
              type: 'MCQ',
              prompt: 'ما وحدة قياس شدة التيار الكهربي؟',
              options: [
                { text: 'الفولت', isCorrect: false },
                { text: 'الأمبير', isCorrect: true },
              ],
            },
            {
              type: 'TRUE_FALSE',
              prompt: 'تقاس المقاومة الكهربية بوحدة الأوم.',
              options: [
                { text: 'صح', isCorrect: true },
                { text: 'خطأ', isCorrect: false },
              ],
            },
          ],
        },
      );
    });

    expect(
      await within(outlineSection).findByText(quizCopy.notices.createdSuccess),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText(savedQuizItem.title),
    ).toBeInTheDocument();
  });

  it('reopens and previews a saved Quiz in Arabic RTL, edits settings & questions, and retains position across reload', async () => {
    const attachmentItem = makeAttachmentItem(1);
    const quizItem = makeQuizItem(2);
    const updatedSummary: LectureQuizSummary = {
      ...BASE_QUIZ_SUMMARY,
      passingScorePercent: 80,
      timeLimitMinutes: null,
      shuffleQuestions: false,
      shuffleOptions: true,
      questionCount: 1,
    };
    const updatedQuizItem: CourseLectureItem = {
      ...quizItem,
      title: 'اختبار قانون أوم المعدل',
      quiz: updatedSummary,
    };
    const updatedDetail: LectureQuizDetail = {
      ...updatedSummary,
      questions: [BASE_QUIZ_DETAIL.questions[1]!],
    };
    const reorderedItems: CourseLectureItem[] = [
      { ...updatedQuizItem, sortOrder: 1 },
      { ...attachmentItem, sortOrder: 2 },
    ];

    mockFetchTeacherCourse
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          course: DRAFT_COURSE,
          permittedOfferings: [OFFERING],
          sections: makeSections([attachmentItem, quizItem]),
          minLecturePricePiasters: 1000,
        },
      })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          course: DRAFT_COURSE,
          permittedOfferings: [OFFERING],
          sections: makeSections(reorderedItems),
          minLecturePricePiasters: 1000,
        },
      });

    mockGetTeacherLectureQuiz.mockResolvedValue({
      ok: true,
      data: {
        item: quizItem,
        quiz: BASE_QUIZ_DETAIL,
      },
    });
    mockUpdateLectureQuizItem.mockResolvedValueOnce({
      ok: true,
      data: {
        item: updatedQuizItem,
        quiz: updatedDetail,
        sections: makeSections([attachmentItem, updatedQuizItem]),
      },
    });
    mockReorderLectureItems.mockResolvedValueOnce({
      ok: true,
      data: {
        sections: makeSections(reorderedItems),
      },
    });

    const firstRender = render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.heading,
    });

    // Reopen and preview in Arabic RTL
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${quizCopy.previewCta}: ${quizItem.title}`,
      }),
    );

    const previewRegion = await within(outlineSection).findByRole('region', {
      name: `${quizCopy.previewHeading}: ${quizItem.title}`,
    });
    expect(previewRegion).toHaveAttribute('dir', 'rtl');
    expect(
      within(previewRegion).getByText('ما وحدة قياس شدة التيار الكهربي؟'),
    ).toBeInTheDocument();
    expect(
      within(previewRegion).getByText('تقاس المقاومة الكهربية بوحدة الأوم.'),
    ).toBeInTheDocument();
    expect(
      within(previewRegion).getAllByText(quizCopy.correctAnswerBadge),
    ).toHaveLength(2);

    // Toggle answer keys visibility
    fireEvent.click(
      within(previewRegion).getByRole('button', {
        name: quizCopy.hideAnswerKeysCta,
      }),
    );
    expect(
      within(previewRegion).queryByText(quizCopy.correctAnswerBadge),
    ).not.toBeInTheDocument();

    // Open Edit Quiz, clear time limit to null, flip shuffle flags independently, delete first question
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${quizCopy.editQuizCta}: ${quizItem.title}`,
      }),
    );

    const editForm = await within(outlineSection).findByRole('form', {
      name: quizCopy.editQuizHeading,
    });
    fireEvent.change(within(editForm).getByLabelText(quizCopy.titleLabel), {
      target: { value: 'اختبار قانون أوم المعدل' },
    });
    fireEvent.change(
      within(editForm).getByLabelText(quizCopy.passingScoreLabel),
      { target: { value: '80' } },
    );
    fireEvent.change(within(editForm).getByLabelText(quizCopy.timeLimitLabel), {
      target: { value: '' },
    });
    fireEvent.click(
      within(editForm).getByLabelText(quizCopy.shuffleQuestionsLabel),
    );
    fireEvent.click(
      within(editForm).getByLabelText(quizCopy.shuffleOptionsLabel),
    );
    fireEvent.click(
      within(editForm).getByRole('button', {
        name: `${quizCopy.removeQuestionCta}: ${quizCopy.questionNumberPrefix} 1`,
      }),
    );

    fireEvent.click(
      within(editForm).getByRole('button', {
        name: quizCopy.saveQuizChangesCta,
      }),
    );

    await waitFor(() => {
      expect(mockUpdateLectureQuizItem).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID,
        quizItem.id,
        {
          title: 'اختبار قانون أوم المعدل',
          passingScorePercent: 80,
          timeLimitMinutes: null,
          shuffleQuestions: false,
          shuffleOptions: true,
          questions: [
            {
              type: 'TRUE_FALSE',
              prompt: 'تقاس المقاومة الكهربية بوحدة الأوم.',
              options: [
                { text: 'صح', isCorrect: true },
                { text: 'خطأ', isCorrect: false },
              ],
            },
          ],
        },
      );
    });

    // Reorder Quiz above PDF Attachment
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.videos.moveItemUpLabel}: ${updatedQuizItem.title}`,
      }),
    );

    await waitFor(() => {
      expect(mockReorderLectureItems).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID,
        { itemIds: [updatedQuizItem.id, attachmentItem.id] },
      );
    });

    // Simulate reload and verify Quiz position and updated title survive
    firstRender.unmount();
    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const reloadedOutline = await screen.findByRole('region', {
      name: copy.heading,
    });
    const renderedIds = Array.from(
      reloadedOutline.querySelectorAll('[data-lecture-item-id]'),
    ).map((el) => el.getAttribute('data-lecture-item-id'));
    expect(renderedIds).toEqual([updatedQuizItem.id, attachmentItem.id]);
    expect(
      within(reloadedOutline).getByText('اختبار قانون أوم المعدل'),
    ).toBeInTheDocument();
  });

  it('allows read-only Arabic RTL Quiz preview when Course is no longer DRAFT while hiding create and edit controls', async () => {
    const publishedCourse: TeacherCourse = {
      ...DRAFT_COURSE,
      status: 'PUBLISHED',
    };
    const quizItem = makeQuizItem(1);

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: publishedCourse,
        permittedOfferings: [OFFERING],
        sections: makeSections([quizItem]),
        minLecturePricePiasters: 1000,
      },
    });
    mockGetTeacherLectureQuiz.mockResolvedValueOnce({
      ok: true,
      data: {
        item: quizItem,
        quiz: BASE_QUIZ_DETAIL,
      },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.heading,
    });

    expect(
      within(outlineSection).queryByRole('button', {
        name: quizCopy.addQuizCta,
      }),
    ).not.toBeInTheDocument();
    expect(
      within(outlineSection).queryByRole('button', {
        name: `${quizCopy.editQuizCta}: ${quizItem.title}`,
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${quizCopy.previewCta}: ${quizItem.title}`,
      }),
    );

    const previewRegion = await within(outlineSection).findByRole('region', {
      name: `${quizCopy.previewHeading}: ${quizItem.title}`,
    });
    expect(previewRegion).toHaveAttribute('dir', 'rtl');
    expect(
      within(previewRegion).getByText(quizCopy.previewRtlBadge),
    ).toBeInTheDocument();
  });

  it('preserves reversed TRUE_FALSE option labels from saved Quiz detail and shows loading indicator only on the active button', async () => {
    const quizItem = makeQuizItem(1, {
      ...BASE_QUIZ_SUMMARY,
      questionCount: 1,
    });
    const reversedTfDetail: LectureQuizDetail = {
      ...BASE_QUIZ_SUMMARY,
      questionCount: 1,
      questions: [
        {
          id: 'e0000000-0000-4000-8000-000000000399',
          type: 'TRUE_FALSE',
          prompt: 'سؤال صح وخطأ بترتيب معكوس',
          sortOrder: 1,
          options: [
            {
              id: 'f0000000-0000-4000-8000-000000000391',
              text: 'خطأ',
              isCorrect: false,
              sortOrder: 1,
              createdAt: '2026-12-15T10:00:00.000Z',
              updatedAt: '2026-12-15T10:00:00.000Z',
            },
            {
              id: 'f0000000-0000-4000-8000-000000000392',
              text: 'صح',
              isCorrect: true,
              sortOrder: 2,
              createdAt: '2026-12-15T10:00:00.000Z',
              updatedAt: '2026-12-15T10:00:00.000Z',
            },
          ],
          createdAt: '2026-12-15T10:00:00.000Z',
          updatedAt: '2026-12-15T10:00:00.000Z',
        },
      ],
    };

    let resolveDetail!: (value: TeacherLectureQuizDetailApiResult) => void;
    const pendingDetail = new Promise<TeacherLectureQuizDetailApiResult>(
      (resolve) => {
        resolveDetail = resolve;
      },
    );

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: DRAFT_COURSE,
        permittedOfferings: [OFFERING],
        sections: makeSections([quizItem]),
        minLecturePricePiasters: 1000,
      },
    });
    mockGetTeacherLectureQuiz.mockReturnValueOnce(pendingDetail);

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.heading,
    });
    const editButton = within(outlineSection).getByRole('button', {
      name: `${quizCopy.editQuizCta}: ${quizItem.title}`,
    });
    const previewButton = within(outlineSection).getByRole('button', {
      name: `${quizCopy.previewCta}: ${quizItem.title}`,
    });

    fireEvent.click(editButton);
    expect(editButton).toHaveTextContent(quizCopy.loadingQuizLabel);
    expect(previewButton).not.toHaveTextContent(quizCopy.loadingQuizLabel);
    expect(previewButton).toBeDisabled();

    resolveDetail({
      ok: true,
      data: { item: quizItem, quiz: reversedTfDetail },
    });

    const editForm = await within(outlineSection).findByRole('form', {
      name: quizCopy.editQuizHeading,
    });
    const radios = within(editForm).getAllByRole('radio');
    expect(radios).toHaveLength(2);
    expect(radios[0]?.closest('label')).toHaveTextContent('خطأ');
    expect(radios[0]).not.toBeChecked();
    expect(radios[1]?.closest('label')).toHaveTextContent('صح');
    expect(radios[1]).toBeChecked();
  });
});
