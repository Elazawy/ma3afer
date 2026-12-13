import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CurrentUser,
  PermittedSubjectOfferingItem,
  TeacherCourse,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type {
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
  });
});
