import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CourseSection,
  CurrentUser,
  PermittedSubjectOfferingItem,
  TeacherCourse,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type {
  CourseLectureMutationApiResult,
  CourseOutlineMutationApiResult,
  CourseSectionMutationApiResult,
  TeacherCourseDetailFetchResult,
  TeacherCourseMutationApiResult,
} from '@/lib/api/teacher-courses';
import { TeacherCourseEditorView } from './TeacherCourseEditorView';

const mockReplace = vi.fn();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();
const mockFetchTeacherCourse =
  vi.fn<(courseId: string) => Promise<TeacherCourseDetailFetchResult>>();
const mockUpdateTeacherCourseDraft =
  vi.fn<
    (
      courseId: string,
      payload: unknown,
    ) => Promise<TeacherCourseMutationApiResult>
  >();
const mockCreateCourseSection =
  vi.fn<
    (
      courseId: string,
      payload: unknown,
    ) => Promise<CourseSectionMutationApiResult>
  >();
const mockUpdateCourseSection =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      payload: unknown,
    ) => Promise<CourseSectionMutationApiResult>
  >();
const mockReorderCourseSections =
  vi.fn<
    (
      courseId: string,
      payload: unknown,
    ) => Promise<CourseOutlineMutationApiResult>
  >();
const mockCreateSectionLecture =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      payload: unknown,
    ) => Promise<CourseLectureMutationApiResult>
  >();
const mockUpdateSectionLecture =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      payload: unknown,
    ) => Promise<CourseLectureMutationApiResult>
  >();
const mockReorderSectionLectures =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      payload: unknown,
    ) => Promise<CourseOutlineMutationApiResult>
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
  updateTeacherCourseDraft: (courseId: string, payload: unknown) =>
    mockUpdateTeacherCourseDraft(courseId, payload),
  createCourseSection: (courseId: string, payload: unknown) =>
    mockCreateCourseSection(courseId, payload),
  updateCourseSection: (
    courseId: string,
    sectionId: string,
    payload: unknown,
  ) => mockUpdateCourseSection(courseId, sectionId, payload),
  reorderCourseSections: (courseId: string, payload: unknown) =>
    mockReorderCourseSections(courseId, payload),
  createSectionLecture: (
    courseId: string,
    sectionId: string,
    payload: unknown,
  ) => mockCreateSectionLecture(courseId, sectionId, payload),
  updateSectionLecture: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    payload: unknown,
  ) => mockUpdateSectionLecture(courseId, sectionId, lectureId, payload),
  reorderSectionLectures: (
    courseId: string,
    sectionId: string,
    payload: unknown,
  ) => mockReorderSectionLectures(courseId, sectionId, payload),
}));

const APPROVED_TEACHER: CurrentUser = {
  id: '550e8400-e29b-41d4-a716-446655440010',
  email: 'teacher@mo3afer.com',
  displayName: 'أستاذ حسن',
  avatarUrl: null,
  role: 'TEACHER',
  onboardingCompleted: true,
  teacherApplicationStatus: 'APPROVED',
};

const PHYSICS_SCIENCE_OFFERING: PermittedSubjectOfferingItem = {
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

const PHYSICS_MATH_OFFERING: PermittedSubjectOfferingItem = {
  id: '40000000-0000-4000-8000-000000000002',
  subjectId: '30000000-0000-4000-8000-000000000001',
  gradeId: '10000000-0000-4000-8000-000000000003',
  trackId: '20000000-0000-4000-8000-000000000004',
  subject: PHYSICS_SCIENCE_OFFERING.subject,
  grade: PHYSICS_SCIENCE_OFFERING.grade,
  track: {
    id: '20000000-0000-4000-8000-000000000004',
    slug: 'scientific-math',
    nameAr: 'علمي رياضة',
    system: 'GENERAL_SECONDARY',
    sortOrder: 4,
  },
};

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
const SECTION_1_ID = '80000000-0000-4000-8000-000000000001';
const SECTION_2_ID = '80000000-0000-4000-8000-000000000002';
const LECTURE_1_ID = '90000000-0000-4000-8000-000000000001';
const LECTURE_2_ID = '90000000-0000-4000-8000-000000000002';

const SAMPLE_FREE_LECTURE = {
  id: LECTURE_1_ID,
  sectionId: SECTION_1_ID,
  title: 'مقدمة التيار الكهربي',
  isFree: true,
  pricePiasters: null,
  sortOrder: 1,
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
};

const SAMPLE_PAID_LECTURE = {
  id: LECTURE_2_ID,
  sectionId: SECTION_1_ID,
  title: 'قانون أوم للدائرة المغلقة',
  isFree: false,
  pricePiasters: 2500,
  sortOrder: 2,
  createdAt: '2026-12-14T10:05:00.000Z',
  updatedAt: '2026-12-14T10:05:00.000Z',
};

const SAMPLE_SECTIONS: CourseSection[] = [
  {
    id: SECTION_1_ID,
    courseId: COURSE_ID,
    title: 'الوحدة الأولى: الكهربية',
    sortOrder: 1,
    lectures: [SAMPLE_FREE_LECTURE, SAMPLE_PAID_LECTURE],
    createdAt: '2026-12-14T09:55:00.000Z',
    updatedAt: '2026-12-14T10:05:00.000Z',
  },
  {
    id: SECTION_2_ID,
    courseId: COURSE_ID,
    title: 'الوحدة الثانية: المغناطيسية',
    sortOrder: 2,
    lectures: [],
    createdAt: '2026-12-14T10:10:00.000Z',
    updatedAt: '2026-12-14T10:10:00.000Z',
  },
];

const SAMPLE_COURSE: TeacherCourse = {
  id: COURSE_ID,
  title: 'فيزياء الكهربية — المسودة الأولى',
  description: 'شرح الفصل الأول بالتفصيل.',
  academicYear: '2026/2027',
  status: 'DRAFT',
  subjectOfferingId: PHYSICS_SCIENCE_OFFERING.id,
  subjectOffering: PHYSICS_SCIENCE_OFFERING,
  createdAt: '2026-12-13T18:00:00.000Z',
  updatedAt: '2026-12-13T18:00:00.000Z',
};

describe('TeacherCourseEditorView', () => {
  const messages = getMessages('ar');
  const copy = messages.teacherCourses;

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchCurrentSession.mockResolvedValue({
      state: 'authenticated',
      user: APPROVED_TEACHER,
    });
  });

  it('reopens an owned Course draft and saves edits across title, description, offering, and Academic Year', async () => {
    const updatedCourse: TeacherCourse = {
      ...SAMPLE_COURSE,
      title: 'فيزياء الثالث الثانوي — النسخة المعدلة',
      description: 'وصف محدّث للوحدة الأولى.',
      academicYear: '2027/2028',
      subjectOfferingId: PHYSICS_MATH_OFFERING.id,
      subjectOffering: PHYSICS_MATH_OFFERING,
      updatedAt: '2026-12-13T19:00:00.000Z',
    };

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING, PHYSICS_MATH_OFFERING],
        sections: [],
        minLecturePricePiasters: 1000,
      },
    });
    mockUpdateTeacherCourseDraft.mockResolvedValueOnce({
      ok: true,
      data: { course: updatedCourse },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const titleInput = (await screen.findByLabelText(
      copy.titleLabel,
    )) as HTMLInputElement;
    expect(titleInput.value).toBe(SAMPLE_COURSE.title);
    expect(
      screen.getByRole('link', { name: copy.editor.backToDashboardCta }),
    ).toHaveAttribute('href', '/teacher');

    fireEvent.change(screen.getByLabelText(copy.offeringLabel), {
      target: { value: PHYSICS_MATH_OFFERING.id },
    });
    fireEvent.change(screen.getByLabelText(copy.academicYearLabel), {
      target: { value: '2027/2028' },
    });
    fireEvent.change(titleInput, {
      target: { value: 'فيزياء الثالث الثانوي — النسخة المعدلة' },
    });
    fireEvent.change(screen.getByLabelText(copy.descriptionLabel), {
      target: { value: 'وصف محدّث للوحدة الأولى.' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: copy.editor.saveChangesCta }),
    );

    await waitFor(() => {
      expect(mockUpdateTeacherCourseDraft).toHaveBeenCalledWith(COURSE_ID, {
        subjectOfferingId: PHYSICS_MATH_OFFERING.id,
        academicYear: '2027/2028',
        title: 'فيزياء الثالث الثانوي — النسخة المعدلة',
        description: 'وصف محدّث للوحدة الأولى.',
      });
    });

    expect(
      await screen.findByText(copy.notices.updatedSuccess),
    ).toBeInTheDocument();
    const summarySection = screen.getByRole('region', {
      name: copy.editor.summaryHeading,
    });
    expect(within(summarySection).getByText('علمي رياضة')).toBeInTheDocument();
    expect(within(summarySection).getByText('2027/2028')).toBeInTheDocument();
  });

  it('preserves the current Subject Offering in the selector when its permission was later revoked', async () => {
    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [],
        sections: [],
        minLecturePricePiasters: 1000,
      },
    });
    mockUpdateTeacherCourseDraft.mockResolvedValueOnce({
      ok: true,
      data: {
        course: {
          ...SAMPLE_COURSE,
          title: 'عنوان محدث بعد سحب الصلاحية',
        },
      },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    expect(
      await screen.findByText(copy.editor.revokedOfferingNotice),
    ).toBeInTheDocument();

    const offeringSelect = screen.getByLabelText(
      copy.offeringLabel,
    ) as HTMLSelectElement;
    expect(offeringSelect.value).toBe(PHYSICS_SCIENCE_OFFERING.id);

    fireEvent.change(screen.getByLabelText(copy.titleLabel), {
      target: { value: 'عنوان محدث بعد سحب الصلاحية' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: copy.editor.saveChangesCta }),
    );

    await waitFor(() => {
      expect(mockUpdateTeacherCourseDraft).toHaveBeenCalledWith(COURSE_ID, {
        subjectOfferingId: PHYSICS_SCIENCE_OFFERING.id,
        academicYear: '2026/2027',
        title: 'عنوان محدث بعد سحب الصلاحية',
        description: 'شرح الفصل الأول بالتفصيل.',
      });
    });
    expect(
      await screen.findByText(copy.notices.updatedSuccess),
    ).toBeInTheDocument();
  });

  it('redirects anonymous and unapproved callers away from the Course editor', async () => {
    mockFetchCurrentSession.mockResolvedValueOnce({ state: 'unauthenticated' });
    mockFetchTeacherCourse.mockResolvedValueOnce({ state: 'unauthenticated' });

    const { unmount } = render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/');
    });
    unmount();

    mockReplace.mockClear();
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        ...APPROVED_TEACHER,
        teacherApplicationStatus: 'SUBMITTED',
      },
    });
    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'approval_required',
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/teacher/apply');
    });
  });

  it('renders a safe not-found view without leaking Course details when another Teacher or invalid ID is requested', async () => {
    mockFetchTeacherCourse.mockResolvedValueOnce({ state: 'not_found' });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    expect(
      await screen.findByText(copy.editor.notFoundTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(copy.editor.notFoundBody)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: copy.editor.backToDashboardCta }),
    ).toHaveAttribute('href', '/teacher');
    expect(screen.queryByLabelText(copy.titleLabel)).not.toBeInTheDocument();
  });

  it('locks editing with a clear notice when the Course is no longer in DRAFT status and retries transient load failures', async () => {
    mockFetchTeacherCourse
      .mockResolvedValueOnce({ state: 'error' })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          course: { ...SAMPLE_COURSE, status: 'IN_REVIEW' },
          permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
          sections: SAMPLE_SECTIONS,
          minLecturePricePiasters: 1000,
        },
      });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      copy.editor.loadError,
    );
    fireEvent.click(
      screen.getByRole('button', { name: messages.workspace.retryCta }),
    );

    expect(
      await screen.findByText(copy.editor.nonDraftReadOnlyNotice),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(copy.titleLabel)).toBeDisabled();
    expect(
      screen.getByRole('button', { name: copy.editor.saveChangesCta }),
    ).toBeDisabled();
    expect(screen.getByText(copy.outline.readOnlyNotice)).toBeInTheDocument();
    expect(screen.getByText('الوحدة الأولى: الكهربية')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: copy.outline.addSectionCta }),
    ).not.toBeInTheDocument();
  });

  it('renders saved ordered Sections and Lectures on reopen and allows adding, editing, and reordering them', async () => {
    const newSection: CourseSection = {
      id: '80000000-0000-4000-8000-000000000003',
      courseId: COURSE_ID,
      title: 'الوحدة الثالثة: الحث الكهرومغناطيسي',
      sortOrder: 3,
      lectures: [],
      createdAt: '2026-12-14T10:20:00.000Z',
      updatedAt: '2026-12-14T10:20:00.000Z',
    };
    const withThirdSection = [...SAMPLE_SECTIONS, newSection];
    const reorderedSections: CourseSection[] = [
      { ...SAMPLE_SECTIONS[1]!, sortOrder: 1 },
      { ...SAMPLE_SECTIONS[0]!, sortOrder: 2 },
      { ...newSection, sortOrder: 3 },
    ];
    const renamedSectionList: CourseSection[] = [
      reorderedSections[0]!,
      { ...reorderedSections[1]!, title: 'الوحدة الأولى: التيار وقانون أوم' },
      reorderedSections[2]!,
    ];
    const reorderedLecturesList: CourseSection[] = [
      renamedSectionList[0]!,
      {
        ...renamedSectionList[1]!,
        lectures: [
          { ...SAMPLE_PAID_LECTURE, sortOrder: 1 },
          { ...SAMPLE_FREE_LECTURE, sortOrder: 2 },
        ],
      },
      renamedSectionList[2]!,
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: SAMPLE_SECTIONS,
        minLecturePricePiasters: 1000,
      },
    });
    mockCreateCourseSection.mockResolvedValueOnce({
      ok: true,
      data: { section: newSection, sections: withThirdSection },
    });
    mockReorderCourseSections.mockResolvedValueOnce({
      ok: true,
      data: { sections: reorderedSections },
    });
    mockUpdateCourseSection.mockResolvedValueOnce({
      ok: true,
      data: {
        section: renamedSectionList[1]!,
        sections: renamedSectionList,
      },
    });
    mockReorderSectionLectures.mockResolvedValueOnce({
      ok: true,
      data: { sections: reorderedLecturesList },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.outline.heading,
    });
    expect(
      within(outlineSection).getByText('الوحدة الأولى: الكهربية'),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText('مقدمة التيار الكهربي'),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText(copy.outline.freePreviewBadge),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText(`25 ${copy.outline.currencyUnit}`),
    ).toBeInTheDocument();

    // Add Section 3
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.sectionTitleLabel),
      { target: { value: 'الوحدة الثالثة: الحث الكهرومغناطيسي' } },
    );
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.addSectionCta,
      }),
    );

    await waitFor(() => {
      expect(mockCreateCourseSection).toHaveBeenCalledWith(COURSE_ID, {
        title: 'الوحدة الثالثة: الحث الكهرومغناطيسي',
      });
    });
    expect(
      await within(outlineSection).findByText(
        'الوحدة الثالثة: الحث الكهرومغناطيسي',
      ),
    ).toBeInTheDocument();

    // Move Section 2 up to position 1
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.moveSectionUpLabel}: الوحدة الثانية: المغناطيسية`,
      }),
    );
    await waitFor(() => {
      expect(mockReorderCourseSections).toHaveBeenCalledWith(COURSE_ID, {
        sectionIds: [SECTION_2_ID, SECTION_1_ID, newSection.id],
      });
    });

    // Edit Section 1 title
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.editSectionCta}: الوحدة الأولى: الكهربية`,
      }),
    );
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.editSectionTitleLabel),
      { target: { value: 'الوحدة الأولى: التيار وقانون أوم' } },
    );
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.saveSectionCta,
      }),
    );
    await waitFor(() => {
      expect(mockUpdateCourseSection).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        { title: 'الوحدة الأولى: التيار وقانون أوم' },
      );
    });
    expect(
      await within(outlineSection).findByText(
        'الوحدة الأولى: التيار وقانون أوم',
      ),
    ).toBeInTheDocument();

    // Move paid Lecture up within Section 1
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.moveLectureUpLabel}: قانون أوم للدائرة المغلقة`,
      }),
    );
    await waitFor(() => {
      expect(mockReorderSectionLectures).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        { lectureIds: [LECTURE_2_ID, LECTURE_1_ID] },
      );
    });

    const section1List = within(outlineSection).getByRole('list', {
      name: 'الوحدة الأولى: التيار وقانون أوم',
    });
    const renderedLectures = within(section1List)
      .getAllByRole('listitem')
      .map((item) => item.getAttribute('data-lecture-id'));
    expect(renderedLectures).toEqual([LECTURE_2_ID, LECTURE_1_ID]);
  });

  it('adds Free Preview and paid Lectures, edits Lecture pricing, and reports invalid client/server prices without losing the saved outline', async () => {
    const newFreeLecture = {
      id: '90000000-0000-4000-8000-000000000003',
      sectionId: SECTION_2_ID,
      title: 'مقدمة الفيض المغناطيسي',
      isFree: true,
      pricePiasters: null,
      sortOrder: 1,
      createdAt: '2026-12-14T10:30:00.000Z',
      updatedAt: '2026-12-14T10:30:00.000Z',
    };
    const afterFreeAdded: CourseSection[] = [
      SAMPLE_SECTIONS[0]!,
      { ...SAMPLE_SECTIONS[1]!, lectures: [newFreeLecture] },
    ];
    const promotedPaidLecture = {
      ...newFreeLecture,
      isFree: false,
      pricePiasters: 3000,
    };
    const afterPromotedPaid: CourseSection[] = [
      SAMPLE_SECTIONS[0]!,
      { ...SAMPLE_SECTIONS[1]!, lectures: [promotedPaidLecture] },
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: SAMPLE_SECTIONS,
        minLecturePricePiasters: 1000,
      },
    });
    mockCreateSectionLecture
      .mockResolvedValueOnce({
        ok: true,
        data: { lecture: newFreeLecture, sections: afterFreeAdded },
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        code: 'LECTURE_PRICE_BELOW_MINIMUM',
        minPricePiasters: 2500,
        message: 'الحد الأدنى لسعر المحاضرة المدفوعة هو 25 ج.م (2500 قرش).',
      });
    mockUpdateSectionLecture.mockResolvedValueOnce({
      ok: true,
      data: { lecture: promotedPaidLecture, sections: afterPromotedPaid },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.outline.heading,
    });
    const section2Item = outlineSection.querySelector(
      `[data-section-id="${SECTION_2_ID}"]`,
    ) as HTMLElement;
    expect(section2Item).not.toBeNull();

    // Open Add Lecture form in Section 2 and create an explicit Free Preview
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.addLectureCta,
      }),
    );
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.lectureTitleLabel),
      { target: { value: 'مقدمة الفيض المغناطيسي' } },
    );
    fireEvent.click(
      within(section2Item).getByRole('radio', {
        name: copy.outline.freePreviewOption,
      }),
    );
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.saveNewLectureCta,
      }),
    );

    await waitFor(() => {
      expect(mockCreateSectionLecture).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_2_ID,
        {
          title: 'مقدمة الفيض المغناطيسي',
          isFree: true,
          pricePiasters: null,
        },
      );
    });
    expect(
      await within(section2Item).findByText('مقدمة الفيض المغناطيسي'),
    ).toBeInTheDocument();

    // Edit that Free Preview -> Paid (30 EGP = 3000 piasters)
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.editLectureCta}: مقدمة الفيض المغناطيسي`,
      }),
    );
    fireEvent.click(
      within(section2Item).getByRole('radio', {
        name: copy.outline.paidLectureOption,
      }),
    );
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.priceEgpLabel),
      { target: { value: '30' } },
    );
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.saveLectureChangesCta,
      }),
    );

    await waitFor(() => {
      expect(mockUpdateSectionLecture).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_2_ID,
        newFreeLecture.id,
        {
          title: 'مقدمة الفيض المغناطيسي',
          isFree: false,
          pricePiasters: 3000,
        },
      );
    });
    expect(
      await within(section2Item).findByText(`30 ${copy.outline.currencyUnit}`),
    ).toBeInTheDocument();

    // Now attempt invalid prices in Add Lecture form: client sub-piaster, client below min, and server-raised min (2500)
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.addLectureCta,
      }),
    );
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.lectureTitleLabel),
      { target: { value: 'محاضرة بسعر غير صالح' } },
    );

    // Client sub-piaster error
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.priceEgpLabel),
      { target: { value: '12.345' } },
    );
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.saveNewLectureCta,
      }),
    );
    expect(await within(section2Item).findByRole('alert')).toHaveTextContent(
      copy.outline.errors.priceSubPiaster,
    );

    // Client below platform minimum (10 EGP)
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.priceEgpLabel),
      { target: { value: '5' } },
    );
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.saveNewLectureCta,
      }),
    );
    expect(await within(section2Item).findByRole('alert')).toHaveTextContent(
      copy.outline.errors.priceBelowMinimumPrefix,
    );

    // Passes client min (15 >= 10), then server rejects with updated minimum 2500 piasters (25 EGP)
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.priceEgpLabel),
      { target: { value: '15' } },
    );
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.saveNewLectureCta,
      }),
    );

    await waitFor(() => {
      expect(mockCreateSectionLecture).toHaveBeenCalledTimes(2);
    });
    expect(await within(section2Item).findByRole('alert')).toHaveTextContent(
      '25',
    );

    // Saved outline remains completely intact after all invalid price attempts
    expect(
      within(outlineSection).getByText('الوحدة الأولى: الكهربية'),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText('قانون أوم للدائرة المغلقة'),
    ).toBeInTheDocument();
    expect(
      within(section2Item).getByText('مقدمة الفيض المغناطيسي'),
    ).toBeInTheDocument();
    expect(
      within(section2Item).getByText(`30 ${copy.outline.currencyUnit}`),
    ).toBeInTheDocument();
  });

  it('allows renaming a grandfathered paid Lecture below a raised platform minimum without forcing a price change', async () => {
    const grandfatheredLecture = {
      ...SAMPLE_PAID_LECTURE,
      pricePiasters: 1500,
    };
    const renamedLecture = {
      ...grandfatheredLecture,
      title: 'قانون أوم — نسخة منقحة',
    };
    const initialSections: CourseSection[] = [
      { ...SAMPLE_SECTIONS[0]!, lectures: [grandfatheredLecture] },
    ];
    const updatedSections: CourseSection[] = [
      { ...SAMPLE_SECTIONS[0]!, lectures: [renamedLecture] },
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: initialSections,
        minLecturePricePiasters: 2500,
      },
    });
    mockUpdateSectionLecture.mockResolvedValueOnce({
      ok: true,
      data: { lecture: renamedLecture, sections: updatedSections },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.outline.heading,
    });
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.editLectureCta}: ${grandfatheredLecture.title}`,
      }),
    );
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.lectureTitleLabel),
      { target: { value: 'قانون أوم — نسخة منقحة' } },
    );
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.saveLectureChangesCta,
      }),
    );

    await waitFor(() => {
      expect(mockUpdateSectionLecture).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        grandfatheredLecture.id,
        { title: 'قانون أوم — نسخة منقحة' },
      );
    });
    expect(
      await within(outlineSection).findByText('قانون أوم — نسخة منقحة'),
    ).toBeInTheDocument();
  });
});
