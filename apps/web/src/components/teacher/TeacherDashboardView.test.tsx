import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  COURSE_ERROR_CODES,
  getSuggestedAcademicYears,
  type PermittedSubjectOfferingItem,
  type TeacherCourse,
  type TeacherDashboardResponse,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type {
  TeacherCourseMutationApiResult,
  TeacherCoursesFetchResult,
} from '@/lib/api/teacher-courses';
import type { TeacherDashboardFetchResult } from '@/lib/api/teacher-dashboard';
import { TeacherDashboardView } from './TeacherDashboardView';

const mockReplace = vi.fn();
const mockFetchTeacherDashboard =
  vi.fn<() => Promise<TeacherDashboardFetchResult>>();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();
const mockFetchTeacherCourses =
  vi.fn<() => Promise<TeacherCoursesFetchResult>>();
const mockCreateTeacherCourseDraft =
  vi.fn<(payload: unknown) => Promise<TeacherCourseMutationApiResult>>();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/teacher-dashboard', () => ({
  fetchTeacherDashboard: () => mockFetchTeacherDashboard(),
}));

vi.mock('@/lib/api/teacher-courses', () => ({
  fetchTeacherCourses: () => mockFetchTeacherCourses(),
  createTeacherCourseDraft: (payload: unknown) =>
    mockCreateTeacherCourseDraft(payload),
}));

const PHYSICS_OFFERING: PermittedSubjectOfferingItem = {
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

const EXISTING_COURSE: TeacherCourse = {
  id: '70000000-0000-4000-8000-000000000001',
  title: 'فيزياء الكهربية — المسودة الأولى',
  description: 'مقدمة في التيار الكهربي وقانون أوم.',
  academicYear: '2026/2027',
  status: 'DRAFT',
  subjectOfferingId: PHYSICS_OFFERING.id,
  subjectOffering: PHYSICS_OFFERING,
  submittedAt: null,
  reviewedAt: null,
  rejectionReason: null,
  adminApprovedAt: null,
  publishedAt: null,
  unpublishedAt: null,
  unpublishedByRole: null,
  unpublishReason: null,
  createdAt: '2026-12-13T18:00:00.000Z',
  updatedAt: '2026-12-13T18:00:00.000Z',
};

const sampleDashboard: TeacherDashboardResponse = {
  user: {
    id: '550e8400-e29b-41d4-a716-446655440010',
    email: 'teacher@mo3afer.com',
    displayName: 'أستاذ حسن',
    avatarUrl: null,
    role: 'TEACHER',
    onboardingCompleted: true,
    teacherApplicationStatus: 'APPROVED',
  },
  application: {
    id: '550e8400-e29b-41d4-a716-446655440077',
    status: 'APPROVED',
    phone: '+201055556666',
    phoneVerified: true,
    phoneVerifiedAt: '2026-12-12T12:00:00.000Z',
    yearsOfExperience: 10,
    approvedAt: '2026-12-12T12:00:00.000Z',
  },
  profile: { bio: null, introVideoUrl: null },
  permissions: [
    {
      id: '60000000-0000-4000-8000-000000000001',
      subjectId: '30000000-0000-4000-8000-000000000001',
      gradeId: '10000000-0000-4000-8000-000000000003',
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
      grantedAt: '2026-12-12T12:00:00.000Z',
    },
  ],
};

describe('TeacherDashboardView', () => {
  const messages = getMessages('ar');

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchTeacherCourses.mockResolvedValue({
      state: 'ok',
      data: {
        courses: [],
        permittedOfferings: [PHYSICS_OFFERING],
        approvedCoursesCount: 0,
      },
    });
  });

  it('edits the public bio and clears the intro video on the signed-in Teacher’s dashboard', async ({
    onTestFinished,
  }) => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: {
        ...sampleDashboard,
        profile: {
          bio: 'مدرس فيزياء',
          introVideoUrl: 'https://example.org/intro',
        },
      },
    });
    const updated = { bio: 'مدرس الفيزياء الحديثة', introVideoUrl: null };
    const save = vi.fn().mockResolvedValueOnce(Response.json(updated));
    vi.stubGlobal('fetch', save);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    render(<TeacherDashboardView messages={messages} />);
    const bio = await screen.findByLabelText('نبذة عنك');
    expect(bio).toHaveValue('مدرس فيزياء');
    expect(screen.getByRole('link', { name: 'عرض صفحتي' })).toHaveAttribute(
      'href',
      `/teachers/${sampleDashboard.user.id}`,
    );
    fireEvent.change(bio, { target: { value: updated.bio } });
    const video = screen.getByLabelText('رابط الفيديو التعريفي');
    expect(video).toHaveValue('https://example.org/intro');
    fireEvent.change(video, { target: { value: 'http://example.org/intro' } });
    const submit = screen.getByRole('button', { name: 'حفظ التغييرات' });
    fireEvent.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTPS');
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(video, { target: { value: '' } });
    fireEvent.click(submit);
    expect(await screen.findByText('تم تحديث صفحتك العامة.')).toBeVisible();
    const request = save.mock.calls[0]![0] as Request;
    expect(new URL(request.url).pathname).toBe('/teacher/profile');
    expect(request.method).toBe('PUT');
    expect(request.credentials).toBe('include');
    expect(await request.json()).toEqual(updated);
  });

  it('renders approved Teacher profile, manually verified phone badge, and granted Teaching Permissions', async () => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: sampleDashboard,
    });

    render(<TeacherDashboardView messages={messages} />);

    expect(await screen.findByText('أستاذ حسن')).toBeInTheDocument();
    expect(screen.getByText('+201055556666')).toHaveAttribute('dir', 'ltr');
    expect(
      screen.getByText(messages.teacherDashboard.phoneVerifiedBadge),
    ).toBeInTheDocument();
    expect(screen.getByText('الفيزياء')).toBeInTheDocument();
    expect(screen.getByText('الصف الثالث الثانوي')).toBeInTheDocument();
    expect(
      screen.getByText(messages.teacherDashboard.badge),
    ).toBeInTheDocument();
  });

  it('redirects pending or rejected Teachers back to /teacher/apply on direct dashboard access', async () => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'approval_required',
    });
    mockFetchTeacherCourses.mockResolvedValueOnce({
      state: 'approval_required',
    });

    render(<TeacherDashboardView messages={messages} />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/teacher/apply');
    });
  });

  it('redirects Students/Admins to their home route and retries cleanly on transient errors', async () => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({ state: 'forbidden' });
    mockFetchTeacherCourses.mockResolvedValueOnce({ state: 'forbidden' });
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440001',
        email: 'student@mo3afer.com',
        displayName: 'طالب',
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
    });

    const { unmount } = render(<TeacherDashboardView messages={messages} />);
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/student');
    });
    unmount();

    mockFetchTeacherDashboard
      .mockResolvedValueOnce({ state: 'error' })
      .mockResolvedValueOnce({ state: 'ok', data: sampleDashboard });
    mockFetchTeacherCourses
      .mockResolvedValueOnce({ state: 'error' })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          courses: [],
          permittedOfferings: [PHYSICS_OFFERING],
          approvedCoursesCount: 0,
        },
      });

    render(<TeacherDashboardView messages={messages} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      messages.teacherDashboard.loadError,
    );
    fireEvent.click(
      screen.getByRole('button', { name: messages.workspace.retryCta }),
    );
    expect(await screen.findByText('الفيزياء')).toBeInTheDocument();
  });

  it('reflects post-approval permission additions, selective revocations, and empty state on subsequent dashboard reads', async () => {
    const addedPermission = {
      id: '60000000-0000-4000-8000-000000000002',
      subjectId: '30000000-0000-4000-8000-000000000002',
      gradeId: '10000000-0000-4000-8000-000000000002',
      subject: {
        id: '30000000-0000-4000-8000-000000000002',
        slug: 'chemistry',
        nameAr: 'الكيمياء',
        sortOrder: 2,
      },
      grade: {
        id: '10000000-0000-4000-8000-000000000002',
        slug: 'secondary-2',
        nameAr: 'الصف الثاني الثانوي',
        sortOrder: 2,
      },
      grantedAt: '2026-12-12T14:00:00.000Z',
    };

    // Read 1: initial Physics + newly granted Chemistry
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: {
        ...sampleDashboard,
        permissions: [...sampleDashboard.permissions, addedPermission],
      },
    });
    const firstRender = render(<TeacherDashboardView messages={messages} />);
    expect(await screen.findByText('الفيزياء')).toBeInTheDocument();
    expect(screen.getByText('الكيمياء')).toBeInTheDocument();
    expect(screen.getByText('الصف الثاني الثانوي')).toBeInTheDocument();
    firstRender.unmount();

    // Read 2: Physics revoked -> Chemistry remains visible while Physics is absent
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: {
        ...sampleDashboard,
        permissions: [addedPermission],
      },
    });
    const secondRender = render(<TeacherDashboardView messages={messages} />);
    expect(await screen.findByText('الكيمياء')).toBeInTheDocument();
    expect(screen.queryByText('الفيزياء')).not.toBeInTheDocument();
    secondRender.unmount();

    // Read 3: All permissions revoked -> renders empty state and count 0
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: {
        ...sampleDashboard,
        permissions: [],
      },
    });
    mockFetchTeacherCourses.mockResolvedValueOnce({
      state: 'ok',
      data: {
        courses: [],
        permittedOfferings: [],
        approvedCoursesCount: 0,
      },
    });
    render(<TeacherDashboardView messages={messages} />);
    expect(
      await screen.findByText(messages.teacherDashboard.emptyPermissions),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.teacherCourses.noPermittedOfferingsTitle),
    ).toBeInTheDocument();
  });

  it('displays saved Course drafts with Academic Year and edit link, and creates a new draft from permitted offerings', async () => {
    const suggestedYears = getSuggestedAcademicYears();
    const targetYear = suggestedYears[1] ?? suggestedYears[0]!;
    const createdCourse: TeacherCourse = {
      ...EXISTING_COURSE,
      id: '70000000-0000-4000-8000-000000000002',
      title: 'مراجعة الفيزياء النهائية',
      description: 'مراجعة شاملة قبل الامتحان.',
      academicYear: targetYear,
    };

    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: sampleDashboard,
    });
    mockFetchTeacherCourses.mockResolvedValueOnce({
      state: 'ok',
      data: {
        courses: [EXISTING_COURSE],
        permittedOfferings: [PHYSICS_OFFERING],
        approvedCoursesCount: 0,
      },
    });
    mockCreateTeacherCourseDraft.mockResolvedValueOnce({
      ok: true,
      data: { course: createdCourse },
    });

    render(<TeacherDashboardView messages={messages} />);

    expect(
      await screen.findByText('فيزياء الكهربية — المسودة الأولى'),
    ).toBeInTheDocument();
    expect(screen.getByText('2026/2027')).toHaveAttribute('dir', 'ltr');
    const existingEditLink = screen.getByRole('link', {
      name: messages.teacherCourses.openForEditCta,
    });
    expect(existingEditLink).toHaveAttribute(
      'href',
      `/teacher/courses/${EXISTING_COURSE.id}`,
    );

    // Open create form
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherCourses.openCreateFormCta,
      }),
    );

    const offeringSelect = screen.getByLabelText(
      messages.teacherCourses.offeringLabel,
    );
    const yearSelect = screen.getByLabelText(
      messages.teacherCourses.academicYearLabel,
    );
    const titleInput = screen.getByLabelText(
      messages.teacherCourses.titleLabel,
    );
    const descriptionInput = screen.getByLabelText(
      messages.teacherCourses.descriptionLabel,
    );

    // Explicit empty offering placeholder choice stays empty and triggers localized i18n error
    fireEvent.change(offeringSelect, { target: { value: '' } });
    expect((offeringSelect as HTMLSelectElement).value).toBe('');
    fireEvent.change(titleInput, { target: { value: 'أب' } });

    // Invalid offering + short title are caught client-side before sending API request
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherCourses.createSubmitCta,
      }),
    );
    expect(mockCreateTeacherCourseDraft).not.toHaveBeenCalled();
    expect(offeringSelect).toHaveAttribute('aria-invalid', 'true');
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');
    expect(
      screen.getByText(messages.teacherCourses.errors.invalidTitle),
    ).toBeInTheDocument();

    // Restore valid offering, fill valid title & description, and submit
    fireEvent.change(offeringSelect, {
      target: { value: PHYSICS_OFFERING.id },
    });
    fireEvent.change(yearSelect, { target: { value: targetYear } });
    fireEvent.change(titleInput, {
      target: { value: 'مراجعة الفيزياء النهائية' },
    });
    fireEvent.change(descriptionInput, {
      target: { value: 'مراجعة شاملة قبل الامتحان.' },
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherCourses.createSubmitCta,
      }),
    );

    await waitFor(() => {
      expect(mockCreateTeacherCourseDraft).toHaveBeenCalledWith({
        subjectOfferingId: PHYSICS_OFFERING.id,
        academicYear: targetYear,
        title: 'مراجعة الفيزياء النهائية',
        description: 'مراجعة شاملة قبل الامتحان.',
      });
    });

    expect(
      await screen.findByText('مراجعة الفيزياء النهائية'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.teacherCourses.notices.createdSuccess),
    ).toBeInTheDocument();
    const openCreatedLink = screen.getByRole('link', {
      name: messages.teacherCourses.openCreatedCourseCta,
    });
    expect(openCreatedLink).toHaveAttribute(
      'href',
      `/teacher/courses/${createdCourse.id}`,
    );
  });

  it('surfaces permission error feedback when creating a Course draft fails authorization on submit', async () => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: sampleDashboard,
    });
    mockFetchTeacherCourses.mockResolvedValueOnce({
      state: 'ok',
      data: {
        courses: [],
        permittedOfferings: [PHYSICS_OFFERING],
        approvedCoursesCount: 0,
      },
    });
    mockCreateTeacherCourseDraft.mockResolvedValueOnce({
      ok: false,
      status: 403,
      code: COURSE_ERROR_CODES.TEACHING_PERMISSION_REQUIRED,
      message: 'لا تمتلك صلاحية تدريس معتمدة لهذه المادة وهذا الصف الدراسي.',
    });

    render(<TeacherDashboardView messages={messages} />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: messages.teacherCourses.openCreateFormCta,
      }),
    );
    fireEvent.change(
      screen.getByLabelText(messages.teacherCourses.titleLabel),
      { target: { value: 'كورس فيزياء حديثة' } },
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherCourses.createSubmitCta,
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      messages.teacherCourses.errors.permissionRequired,
    );
  });

  it('displays approval progress and the public page link for a PUBLISHED course', async () => {
    const publishedCourse: TeacherCourse = {
      ...EXISTING_COURSE,
      status: 'PUBLISHED',
      submittedAt: '2026-12-13T18:30:00.000Z',
      reviewedAt: '2026-12-13T19:00:00.000Z',
      adminApprovedAt: '2026-12-13T19:00:00.000Z',
      publishedAt: '2026-12-13T19:00:00.000Z',
    };
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: sampleDashboard,
    });
    mockFetchTeacherCourses.mockResolvedValueOnce({
      state: 'ok',
      data: {
        courses: [publishedCourse],
        permittedOfferings: [PHYSICS_OFFERING],
        approvedCoursesCount: 0,
      },
    });

    render(<TeacherDashboardView messages={messages} />);

    expect(await screen.findByText(publishedCourse.title)).toBeInTheDocument();
    expect(
      screen.getByText(messages.teacherCourses.moderation.progressLabel, {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/0\s*\/\s*3/)).toBeInTheDocument();
    const publicLink = screen.getByRole('link', {
      name: messages.teacherCourses.moderation.viewPublicPageCta,
    });
    expect(publicLink).toHaveAttribute(
      'href',
      `/courses/${publishedCourse.id}`,
    );
  });
});
