import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { File as TestFile } from 'node:buffer';
import { createHash, webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CourseLecture,
  CourseLectureItem,
  CourseSection,
  CurrentUser,
  LectureQuizDetail,
  LectureQuizImageCompleteResponse,
  LectureQuizImageFailResponse,
  LectureQuizImageUploadResponse,
  LectureQuizSummary,
  PermittedSubjectOfferingItem,
  QuizImageAsset,
  TeacherCourse,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type {
  CourseOutlineMutationApiResult,
  LectureQuizImageCompleteApiResult,
  LectureQuizImageFailApiResult,
  LectureQuizImageUploadApiResult,
  TeacherCourseDetailFetchResult,
  TeacherLectureQuizDetailApiResult,
  TeacherLectureQuizMutationApiResult,
} from '@/lib/api/teacher-courses';
import type {
  BunnyStorageUploadResult,
  UploadFileToBunnyStorageParams,
} from '@/lib/media/bunny-storage-upload';
import { LectureFormPanel } from './LectureFormPanel';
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
const mockCreateLectureQuizImageUpload =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      payload: unknown,
    ) => Promise<LectureQuizImageUploadApiResult>
  >();
const mockCompleteLectureQuizImageUpload =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      imageId: string,
      payload: unknown,
    ) => Promise<LectureQuizImageCompleteApiResult>
  >();
const mockFailLectureQuizImageUpload =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      imageId: string,
      payload: unknown,
    ) => Promise<LectureQuizImageFailApiResult>
  >();
const mockUploadFileToBunnyStorage =
  vi.fn<
    (
      params: UploadFileToBunnyStorageParams,
    ) => Promise<BunnyStorageUploadResult>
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
  createLectureQuizImageUpload: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    payload: unknown,
  ) =>
    mockCreateLectureQuizImageUpload(courseId, sectionId, lectureId, payload),
  completeLectureQuizImageUpload: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    imageId: string,
    payload: unknown,
  ) =>
    mockCompleteLectureQuizImageUpload(
      courseId,
      sectionId,
      lectureId,
      imageId,
      payload,
    ),
  failLectureQuizImageUpload: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    imageId: string,
    payload: unknown,
  ) =>
    mockFailLectureQuizImageUpload(
      courseId,
      sectionId,
      lectureId,
      imageId,
      payload,
    ),
}));

vi.mock('@/lib/media/bunny-storage-upload', () => ({
  uploadFileToBunnyStorage: (params: UploadFileToBunnyStorageParams) =>
    mockUploadFileToBunnyStorage(params),
  uploadPdfToBunnyStorage: (params: UploadFileToBunnyStorageParams) =>
    mockUploadFileToBunnyStorage(params),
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
  submittedAt: null,
  reviewedAt: null,
  rejectionReason: null,
  adminApprovedAt: null,
  publishedAt: null,
  unpublishedAt: null,
  unpublishedByRole: null,
  unpublishReason: null,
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
      image: null,
      sortOrder: 1,
      options: [
        {
          id: 'f0000000-0000-4000-8000-000000000301',
          text: 'الفولت',
          image: null,
          isCorrect: false,
          sortOrder: 1,
          createdAt: '2026-12-15T10:00:00.000Z',
          updatedAt: '2026-12-15T10:00:00.000Z',
        },
        {
          id: 'f0000000-0000-4000-8000-000000000302',
          text: 'الأمبير',
          image: null,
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
      image: null,
      sortOrder: 2,
      options: [
        {
          id: 'f0000000-0000-4000-8000-000000000303',
          text: 'صح',
          image: null,
          isCorrect: true,
          sortOrder: 1,
          createdAt: '2026-12-15T10:00:00.000Z',
          updatedAt: '2026-12-15T10:00:00.000Z',
        },
        {
          id: 'f0000000-0000-4000-8000-000000000304',
          text: 'خطأ',
          image: null,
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
    isPublished: true,
    unpublishedAt: null,
    unpublishReason: null,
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
    vi.resetAllMocks();
    mockFetchCurrentSession.mockResolvedValue({
      state: 'authenticated',
      user: APPROVED_TEACHER,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    cleanup();
  });

  it('offers only the Lecture’s Quizzes for its Quiz Gate and lets the Teacher remove the selection', async () => {
    const sections = makeSections([makeAttachmentItem(), makeQuizItem(2)]);
    const lecture = sections[0]!.lectures[0]!;
    const save = vi
      .fn()
      .mockResolvedValue({ ok: true, data: { lecture, sections } });
    const panel = (existingLecture: CourseLecture) => (
      <LectureFormPanel
        mode="edit"
        existingLecture={existingLecture}
        idPrefix="edit"
        heading={copy.editLectureHeading}
        submitLabel={copy.saveLectureChangesCta}
        submittingLabel="…"
        copy={copy}
        minLecturePricePiasters={1000}
        busy={false}
        onSubmitPayload={save}
        onSuccess={vi.fn()}
        onMinPriceUpdated={vi.fn()}
        onCancel={vi.fn()}
        onInteractionStart={vi.fn()}
      />
    );
    const { unmount } = render(panel(lecture));
    const select = () =>
      screen.getByRole('combobox', { name: /شرط اجتياز الاختبار/ });
    expect(within(select()).getAllByRole('option')).toHaveLength(2);
    expect(within(select()).getByText(/اختبار قانون أوم/)).toBeInTheDocument();
    const change = (value: string) => {
      fireEvent.change(select(), { target: { value } });
      fireEvent.click(
        screen.getByRole('button', { name: copy.saveLectureChangesCta }),
      );
      expect(save).toHaveBeenLastCalledWith(
        expect.objectContaining({ quizGateItemId: value || null }),
      );
    };
    save.mockResolvedValueOnce({
      ok: false,
      status: 400,
      code: 'VALIDATION_ERROR',
      fieldErrors: { quizGateItemId: 'invalid' },
    });
    change(QUIZ_ITEM_ID);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /اختر اختبارًا من هذه المحاضرة/,
    );
    expect(select()).toHaveAttribute('aria-invalid', 'true');
    unmount();
    render(panel({ ...lecture, quizGateItemId: QUIZ_ITEM_ID }));
    expect(select()).toHaveValue(QUIZ_ITEM_ID);
    change('');
  });

  it('validates answer keys client-side and creates a Quiz with MCQ and TRUE_FALSE questions, passing score, time limit, and independent shuffle settings', async () => {
    const savedQuizItem = makeQuizItem(1);
    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: DRAFT_COURSE,
        permittedOfferings: [OFFERING],
        sections: makeSections([]),
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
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
          packages: [],
          minLecturePricePiasters: 1000,
          approvedCoursesCount: 0,
        },
      })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          course: DRAFT_COURSE,
          permittedOfferings: [OFFERING],
          sections: makeSections(reorderedItems),
          packages: [],
          minLecturePricePiasters: 1000,
          approvedCoursesCount: 0,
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
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 1,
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
          image: null,
          sortOrder: 1,
          options: [
            {
              id: 'f0000000-0000-4000-8000-000000000391',
              text: 'خطأ',
              image: null,
              isCorrect: false,
              sortOrder: 1,
              createdAt: '2026-12-15T10:00:00.000Z',
              updatedAt: '2026-12-15T10:00:00.000Z',
            },
            {
              id: 'f0000000-0000-4000-8000-000000000392',
              text: 'صح',
              image: null,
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
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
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

  it('uploads images directly to Bunny Storage for both questions and options, handles upload failures, and preserves LaTeX + images across save and reopen', async () => {
    vi.stubGlobal('crypto', webcrypto);
    vi.stubGlobal('File', TestFile);

    const qImageBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a]);
    const oImageBytes = Buffer.from('RIFF\x12\x00\x00\x00WEBPVP8 ', 'binary');
    const qChecksum = createHash('sha256').update(qImageBytes).digest('base64');
    const oChecksum = createHash('sha256').update(oImageBytes).digest('base64');

    const questionImageId = '11000000-0000-4000-8000-000000000401';
    const optionImageId = '11000000-0000-4000-8000-000000000402';
    const failedImageId = '11000000-0000-4000-8000-000000000403';
    const attempt1 = '22000000-0000-4000-8000-000000000401';
    const attempt2 = '22000000-0000-4000-8000-000000000402';
    const attempt3 = '22000000-0000-4000-8000-000000000403';

    const questionAsset: QuizImageAsset = {
      id: questionImageId,
      fileName: 'circuit.png',
      mimeType: 'image/png',
      fileSizeBytes: qImageBytes.byteLength,
      url: 'https://cdn.mo3afer.test/courses/1/lectures/2/quiz-images/q.png?token=HS256-q&expires=1797250000',
      urlExpiresAt: '2026-12-15T10:05:00.000Z',
      uploadedAt: '2026-12-15T10:01:00.000Z',
    };
    const optionAsset: QuizImageAsset = {
      id: optionImageId,
      fileName: 'graph.webp',
      mimeType: 'image/webp',
      fileSizeBytes: oImageBytes.byteLength,
      url: 'https://cdn.mo3afer.test/courses/1/lectures/2/quiz-images/o.webp?token=HS256-o&expires=1797250000',
      urlExpiresAt: '2026-12-15T10:05:00.000Z',
      uploadedAt: '2026-12-15T10:02:00.000Z',
    };

    const latexPrompt =
      'ادرس الدائرة التالية ثم احسب $I = \\frac{V}{R}$:\n$$\\int_0^1 x^2\\,dx = \\frac{1}{3}$$';
    const savedDetail: LectureQuizDetail = {
      ...BASE_QUIZ_SUMMARY,
      questionCount: 1,
      questions: [
        {
          id: 'e0000000-0000-4000-8000-000000000411',
          type: 'MCQ',
          prompt: latexPrompt,
          image: questionAsset,
          sortOrder: 1,
          options: [
            {
              id: 'f0000000-0000-4000-8000-000000000411',
              text: '$R = 2\\Omega$',
              image: null,
              isCorrect: false,
              sortOrder: 1,
              createdAt: '2026-12-15T10:02:00.000Z',
              updatedAt: '2026-12-15T10:02:00.000Z',
            },
            {
              id: 'f0000000-0000-4000-8000-000000000412',
              text: '',
              image: optionAsset,
              isCorrect: true,
              sortOrder: 2,
              createdAt: '2026-12-15T10:02:00.000Z',
              updatedAt: '2026-12-15T10:02:00.000Z',
            },
          ],
          createdAt: '2026-12-15T10:02:00.000Z',
          updatedAt: '2026-12-15T10:02:00.000Z',
        },
      ],
    };
    const savedQuizItem = makeQuizItem(1, {
      ...BASE_QUIZ_SUMMARY,
      questionCount: 1,
    });

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: DRAFT_COURSE,
        permittedOfferings: [OFFERING],
        sections: makeSections([]),
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
      },
    });

    // 1. Failed direct upload attempt -> fails gracefully & reports failure
    const failedInit: LectureQuizImageUploadResponse = {
      attemptId: attempt1,
      image: {
        id: failedImageId,
        status: 'UPLOADING',
        fileName: 'circuit.png',
        mimeType: 'image/png',
        fileSizeBytes: qImageBytes.byteLength,
        uploadedAt: null,
        createdAt: '2026-12-15T10:00:00.000Z',
        updatedAt: '2026-12-15T10:00:00.000Z',
      },
      upload: {
        provider: 'BUNNY_STORAGE',
        method: 'PUT',
        uploadUrl: 'https://de-s3.storage.bunnycdn.test/zone/fail.png',
        headers: {
          'Content-Type': 'image/png',
          'x-amz-checksum-sha256': qChecksum,
        },
        maxSizeBytes: 5 * 1024 * 1024,
        expiresAt: '2026-12-15T10:15:00.000Z',
      },
    };
    const qInit: LectureQuizImageUploadResponse = {
      attemptId: attempt2,
      image: { ...failedInit.image, id: questionImageId },
      upload: {
        ...failedInit.upload,
        uploadUrl: 'https://de-s3.storage.bunnycdn.test/zone/q.png',
      },
    };
    const optInit: LectureQuizImageUploadResponse = {
      attemptId: attempt3,
      image: {
        id: optionImageId,
        status: 'UPLOADING',
        fileName: 'graph.webp',
        mimeType: 'image/webp',
        fileSizeBytes: oImageBytes.byteLength,
        uploadedAt: null,
        createdAt: '2026-12-15T10:01:30.000Z',
        updatedAt: '2026-12-15T10:01:30.000Z',
      },
      upload: {
        provider: 'BUNNY_STORAGE',
        method: 'PUT',
        uploadUrl: 'https://de-s3.storage.bunnycdn.test/zone/o.webp',
        headers: {
          'Content-Type': 'image/webp',
          'x-amz-checksum-sha256': oChecksum,
        },
        maxSizeBytes: 5 * 1024 * 1024,
        expiresAt: '2026-12-15T10:15:00.000Z',
      },
    };

    mockCreateLectureQuizImageUpload
      .mockResolvedValueOnce({ ok: true, data: failedInit })
      .mockResolvedValueOnce({ ok: true, data: qInit })
      .mockResolvedValueOnce({ ok: true, data: optInit });
    mockUploadFileToBunnyStorage
      .mockResolvedValueOnce({ ok: false, status: 500, reason: 'http_error' })
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: true });
    mockFailLectureQuizImageUpload.mockResolvedValueOnce({
      ok: true,
      data: {
        image: { ...failedInit.image, status: 'FAILED' },
      } satisfies LectureQuizImageFailResponse,
    });
    mockCompleteLectureQuizImageUpload
      .mockResolvedValueOnce({
        ok: true,
        data: {
          image: questionAsset,
        } satisfies LectureQuizImageCompleteResponse,
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          image: optionAsset,
        } satisfies LectureQuizImageCompleteResponse,
      });

    mockCreateLectureQuizItem.mockResolvedValueOnce({
      ok: true,
      data: {
        item: savedQuizItem,
        quiz: savedDetail,
        sections: makeSections([savedQuizItem]),
      },
    });
    mockGetTeacherLectureQuiz.mockResolvedValueOnce({
      ok: true,
      data: { item: savedQuizItem, quiz: savedDetail },
    });
    mockUpdateLectureQuizItem.mockResolvedValueOnce({
      ok: true,
      data: {
        item: savedQuizItem,
        quiz: savedDetail,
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
      target: { value: 'اختبار بالصور والمعادلات' },
    });

    const q1Group = within(quizForm).getByRole('group', {
      name: `${quizCopy.questionNumberPrefix} 1`,
    });
    const promptInput = within(q1Group).getByLabelText(quizCopy.promptLabel);
    fireEvent.change(promptInput, { target: { value: latexPrompt } });

    // Live RTL KaTeX math preview updates immediately inside editor
    expect(q1Group.querySelectorAll('.katex').length).toBe(2);

    const qImageInput = within(q1Group).getByLabelText(
      `${quizCopy.questionImageLabel} - ${quizCopy.questionNumberPrefix} 1`,
    );

    // Rejects unsupported SVG locally before touching API
    const badSvg = new TestFile([Buffer.from('<svg/>')], 'diagram.svg', {
      type: 'image/svg+xml',
    }) as unknown as File;
    fireEvent.change(qImageInput, { target: { files: [badSvg] } });
    expect(
      await within(q1Group).findByText(
        quizCopy.errors.unsupportedImageMimeType,
      ),
    ).toBeInTheDocument();
    expect(mockCreateLectureQuizImageUpload).not.toHaveBeenCalled();

    // Direct upload failure reports upload-failed and surfaces localized error
    const qPng = new TestFile([qImageBytes], 'circuit.png', {
      type: 'image/png',
    }) as unknown as File;
    fireEvent.change(qImageInput, { target: { files: [qPng] } });
    expect(
      await within(q1Group).findByText(quizCopy.errors.imageDirectUploadFailed),
    ).toBeInTheDocument();
    expect(mockFailLectureQuizImageUpload).toHaveBeenCalledWith(
      COURSE_ID,
      SECTION_ID,
      LECTURE_ID,
      failedImageId,
      { attemptId: attempt1 },
    );

    // Retry question image upload succeeds and shows thumbnail
    fireEvent.change(qImageInput, { target: { files: [qPng] } });
    expect(
      await within(q1Group).findByAltText(
        `${quizCopy.questionImageAltPrefix} 1`,
      ),
    ).toHaveAttribute('src', questionAsset.url);
    expect(mockCreateLectureQuizImageUpload).toHaveBeenLastCalledWith(
      COURSE_ID,
      SECTION_ID,
      LECTURE_ID,
      expect.objectContaining({
        fileName: 'circuit.png',
        mimeType: 'image/png',
        fileSizeBytes: qImageBytes.byteLength,
        checksumSha256: qChecksum,
      }),
    );

    // Option 1: LaTeX text only; Option 2: image-only MCQ option (no text required!)
    fireEvent.change(
      within(q1Group).getByLabelText(`${quizCopy.optionTextLabel} 1`),
      { target: { value: '$R = 2\\Omega$' } },
    );
    const opt2ImageInput = within(q1Group).getByLabelText(
      `${quizCopy.optionImageLabel} 2 - ${quizCopy.questionNumberPrefix} 1`,
    );
    const oWebp = new TestFile([oImageBytes], 'graph.webp', {
      type: 'image/webp',
    }) as unknown as File;
    fireEvent.change(opt2ImageInput, { target: { files: [oWebp] } });
    expect(
      await within(q1Group).findByAltText(
        `${quizCopy.optionImageAltPrefix} 2 - ${quizCopy.questionNumberPrefix} 1`,
      ),
    ).toHaveAttribute('src', optionAsset.url);

    // Remove blank options 3 and 4, select option 2 as correct
    for (const optionNumber of [4, 3]) {
      fireEvent.click(
        within(q1Group).getByRole('button', {
          name: `${quizCopy.removeOptionCta} ${optionNumber}`,
        }),
      );
    }
    fireEvent.click(
      within(q1Group).getByLabelText(
        `${quizCopy.selectCorrectOptionLabel}: ${quizCopy.optionTextLabel} 2`,
      ),
    );

    fireEvent.click(
      within(quizForm).getByRole('button', { name: quizCopy.saveQuizCta }),
    );

    await waitFor(() => {
      expect(mockCreateLectureQuizItem).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID,
        expect.objectContaining({
          questions: [
            {
              type: 'MCQ',
              prompt: latexPrompt,
              imageId: questionImageId,
              options: [
                { text: '$R = 2\\Omega$', isCorrect: false },
                { text: '', imageId: optionImageId, isCorrect: true },
              ],
            },
          ],
        }),
      );
    });

    // Reopen Quiz for editing: raw LaTeX & both question/option images are preserved verbatim
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${quizCopy.editQuizCta}: ${savedQuizItem.title}`,
      }),
    );

    const editForm = await within(outlineSection).findByRole('form', {
      name: quizCopy.editQuizHeading,
    });
    const reopenedPrompt = within(editForm).getByLabelText(
      quizCopy.promptLabel,
    ) as HTMLTextAreaElement;
    expect(reopenedPrompt.value).toBe(latexPrompt);
    expect(
      within(editForm).getByAltText(`${quizCopy.questionImageAltPrefix} 1`),
    ).toHaveAttribute('src', questionAsset.url);
    expect(
      within(editForm).getByAltText(
        `${quizCopy.optionImageAltPrefix} 2 - ${quizCopy.questionNumberPrefix} 1`,
      ),
    ).toHaveAttribute('src', optionAsset.url);

    // Remove question image and save update -> question omits imageId while option retains its imageId
    fireEvent.click(
      within(editForm).getByRole('button', {
        name: `${quizCopy.removeImageCta}: ${quizCopy.questionImageLabel} - ${quizCopy.questionNumberPrefix} 1`,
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
        QUIZ_ITEM_ID,
        expect.objectContaining({
          questions: [
            {
              type: 'MCQ',
              prompt: latexPrompt,
              options: [
                { text: '$R = 2\\Omega$', isCorrect: false },
                { text: '', imageId: optionImageId, isCorrect: true },
              ],
            },
          ],
        }),
      );
    });
  });

  it('renders an Arabic RTL preview with KaTeX math, question and option images, and correct-answer association strictly scoped to each question/option', async () => {
    const q1Id = 'e0000000-0000-4000-8000-000000000501';
    const q2Id = 'e0000000-0000-4000-8000-000000000502';
    const opt1Id = 'f0000000-0000-4000-8000-000000000501';
    const opt2Id = 'f0000000-0000-4000-8000-000000000502';
    const opt3Id = 'f0000000-0000-4000-8000-000000000503';
    const opt4Id = 'f0000000-0000-4000-8000-000000000504';

    const quizItem = makeQuizItem(1, {
      ...BASE_QUIZ_SUMMARY,
      questionCount: 2,
    });
    const richPreviewDetail: LectureQuizDetail = {
      ...BASE_QUIZ_SUMMARY,
      questionCount: 2,
      questions: [
        {
          id: q1Id,
          type: 'MCQ',
          prompt:
            'احسب المقاومة المكافئة للدائرة $R_{eq} = R_1 + R_2$ الموضحة بالرسم:',
          image: {
            id: '11000000-0000-4000-8000-000000000501',
            fileName: 'q1-circuit.png',
            mimeType: 'image/png',
            fileSizeBytes: 4096,
            url: 'https://cdn.mo3afer.test/courses/1/lectures/2/quiz-images/q1.png?token=HS256-q1&expires=1797250000',
            urlExpiresAt: '2026-12-15T10:05:00.000Z',
            uploadedAt: '2026-12-15T10:00:00.000Z',
          },
          sortOrder: 1,
          options: [
            {
              id: opt1Id,
              text: '$4\\Omega$',
              image: null,
              isCorrect: false,
              sortOrder: 1,
              createdAt: '2026-12-15T10:00:00.000Z',
              updatedAt: '2026-12-15T10:00:00.000Z',
            },
            {
              id: opt2Id,
              text: 'المنحنى الصحيح $\\frac{V}{I} = R$',
              image: {
                id: '11000000-0000-4000-8000-000000000502',
                fileName: 'opt2-graph.webp',
                mimeType: 'image/webp',
                fileSizeBytes: 3072,
                url: 'https://cdn.mo3afer.test/courses/1/lectures/2/quiz-images/o2.webp?token=HS256-o2&expires=1797250000',
                urlExpiresAt: '2026-12-15T10:05:00.000Z',
                uploadedAt: '2026-12-15T10:00:00.000Z',
              },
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
          id: q2Id,
          type: 'TRUE_FALSE',
          prompt: 'العلاقة $$P = I^2 R$$ تحسب القدرة الكهربية المستنفذة.',
          image: null,
          sortOrder: 2,
          options: [
            {
              id: opt3Id,
              text: 'صح',
              image: null,
              isCorrect: true,
              sortOrder: 1,
              createdAt: '2026-12-15T10:00:00.000Z',
              updatedAt: '2026-12-15T10:00:00.000Z',
            },
            {
              id: opt4Id,
              text: 'خطأ',
              image: null,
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

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: DRAFT_COURSE,
        permittedOfferings: [OFFERING],
        sections: makeSections([quizItem]),
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
      },
    });
    mockGetTeacherLectureQuiz.mockResolvedValueOnce({
      ok: true,
      data: { item: quizItem, quiz: richPreviewDetail },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.heading,
    });
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${quizCopy.previewCta}: ${quizItem.title}`,
      }),
    );

    const previewRegion = await within(outlineSection).findByRole('region', {
      name: `${quizCopy.previewHeading}: ${quizItem.title}`,
    });
    expect(previewRegion).toHaveAttribute('dir', 'rtl');

    // Question 1 strictly holds Q1 Arabic text, Q1 KaTeX formula, Q1 image, and Q1 options
    const q1Card = previewRegion.querySelector<HTMLElement>(
      `[data-question-id="${q1Id}"]`,
    );
    const q2Card = previewRegion.querySelector<HTMLElement>(
      `[data-question-id="${q2Id}"]`,
    );
    expect(q1Card).not.toBeNull();
    expect(q2Card).not.toBeNull();
    if (!q1Card || !q2Card) {
      throw new Error('Expected question preview cards');
    }

    expect(q1Card).toHaveTextContent('احسب المقاومة المكافئة للدائرة');
    expect(q1Card.querySelector('.quiz-math-inline')).toHaveAttribute(
      'dir',
      'ltr',
    );
    expect(q1Card.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(3);
    expect(
      within(q1Card).getByAltText(`${quizCopy.questionImageAltPrefix} 1`),
    ).toHaveAttribute(
      'src',
      'https://cdn.mo3afer.test/courses/1/lectures/2/quiz-images/q1.png?token=HS256-q1&expires=1797250000',
    );

    // Option 2 inside Q1 strictly holds option 2's Arabic text, KaTeX, image, and correct answer badge
    const opt1Row = q1Card.querySelector<HTMLElement>(
      `[data-option-id="${opt1Id}"]`,
    );
    const opt2Row = q1Card.querySelector<HTMLElement>(
      `[data-option-id="${opt2Id}"]`,
    );
    expect(opt1Row).toHaveAttribute('data-correct', 'false');
    expect(opt2Row).toHaveAttribute('data-correct', 'true');
    if (!opt1Row || !opt2Row) {
      throw new Error('Expected option rows inside Q1');
    }
    expect(
      within(opt1Row).queryByText(quizCopy.correctAnswerBadge),
    ).not.toBeInTheDocument();
    expect(within(opt2Row)).toBeTruthy();
    expect(opt2Row).toHaveTextContent('المنحنى الصحيح');
    expect(opt2Row.querySelector('.katex')).not.toBeNull();
    expect(
      within(opt2Row).getByAltText(
        `${quizCopy.optionImageAltPrefix} 2 - ${quizCopy.questionNumberPrefix} 1`,
      ),
    ).toHaveAttribute(
      'src',
      'https://cdn.mo3afer.test/courses/1/lectures/2/quiz-images/o2.webp?token=HS256-o2&expires=1797250000',
    );
    expect(
      within(opt2Row).getByText(quizCopy.correctAnswerBadge),
    ).toBeInTheDocument();

    // Question 2 holds display KaTeX formula and no Q1 image bleed
    expect(q2Card.querySelector('.quiz-math-display')).toHaveAttribute(
      'dir',
      'ltr',
    );
    expect(
      within(q2Card).queryByAltText(`${quizCopy.questionImageAltPrefix} 1`),
    ).not.toBeInTheDocument();

    // Toggling answer keys hides the badge while preserving question/option content
    fireEvent.click(
      within(previewRegion).getByRole('button', {
        name: quizCopy.hideAnswerKeysCta,
      }),
    );
    expect(
      within(previewRegion).queryByText(quizCopy.correctAnswerBadge),
    ).not.toBeInTheDocument();
  });
});
