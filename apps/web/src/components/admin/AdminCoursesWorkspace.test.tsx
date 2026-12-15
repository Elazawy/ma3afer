import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AdminCourseCounts,
  AdminCourseDetail,
  AdminCourseSummary,
  CourseLecture,
  CourseSection,
  PermittedSubjectOfferingItem,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import { AdminShellView } from './AdminShellView';
import { AdminCoursesWorkspace } from './AdminCoursesWorkspace';

const mockReplace = vi.fn();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();

const mockFetchAdminCourses = vi.fn();
const mockFetchAdminCourseDetail = vi.fn();
const mockApproveAdminCourse = vi.fn();
const mockRejectAdminCourse = vi.fn();
const mockUnpublishAdminCourse = vi.fn();
const mockRepublishAdminCourse = vi.fn();
const mockUnpublishAdminCourseLecture = vi.fn();
const mockRepublishAdminCourseLecture = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/admin-courses', () => ({
  fetchAdminCourses: (...args: unknown[]) => mockFetchAdminCourses(...args),
  fetchAdminCourseDetail: (...args: unknown[]) =>
    mockFetchAdminCourseDetail(...args),
  approveAdminCourse: (...args: unknown[]) => mockApproveAdminCourse(...args),
  rejectAdminCourse: (...args: unknown[]) => mockRejectAdminCourse(...args),
  unpublishAdminCourse: (...args: unknown[]) =>
    mockUnpublishAdminCourse(...args),
  republishAdminCourse: (...args: unknown[]) =>
    mockRepublishAdminCourse(...args),
  unpublishAdminCourseLecture: (...args: unknown[]) =>
    mockUnpublishAdminCourseLecture(...args),
  republishAdminCourseLecture: (...args: unknown[]) =>
    mockRepublishAdminCourseLecture(...args),
}));

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
const SECTION_ID = '80000000-0000-4000-8000-000000000001';
const LECTURE_1_ID = '90000000-0000-4000-8000-000000000001';
const LECTURE_2_ID = '90000000-0000-4000-8000-000000000002';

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
    slug: 'scientific-science',
    nameAr: 'علمي علوم',
    system: 'GENERAL_SECONDARY',
    sortOrder: 2,
  },
};

const BASE_COUNTS: AdminCourseCounts = {
  inReview: 2,
  published: 1,
  rejected: 1,
  unpublished: 1,
};

const FREE_LECTURE: CourseLecture = {
  id: LECTURE_1_ID,
  sectionId: SECTION_ID,
  title: 'المحاضرة التمهيدية: التيار الكهربي',
  isFree: true,
  pricePiasters: null,
  sortOrder: 1,
  isPublished: true,
  unpublishedAt: null,
  unpublishReason: null,
  items: [],
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
};

const PAID_LECTURE: CourseLecture = {
  id: LECTURE_2_ID,
  sectionId: SECTION_ID,
  title: 'قانون أوم للدائرة المغلقة',
  isFree: false,
  pricePiasters: 3500,
  sortOrder: 2,
  isPublished: true,
  unpublishedAt: null,
  unpublishReason: null,
  items: [],
  createdAt: '2026-12-14T10:05:00.000Z',
  updatedAt: '2026-12-14T10:05:00.000Z',
};

const BASE_SECTIONS: CourseSection[] = [
  {
    id: SECTION_ID,
    courseId: COURSE_ID,
    title: 'الوحدة الأولى: الكهربية',
    sortOrder: 1,
    lectures: [FREE_LECTURE, PAID_LECTURE],
    createdAt: '2026-12-14T09:55:00.000Z',
    updatedAt: '2026-12-14T10:05:00.000Z',
  },
];

const IN_REVIEW_SUMMARY: AdminCourseSummary = {
  id: COURSE_ID,
  title: 'فيزياء الكهربية — الصف الثالث الثانوي',
  description: 'شرح شامل للتيار وقوانين كيرشوف.',
  academicYear: '2026/2027',
  status: 'IN_REVIEW',
  subjectOfferingId: PHYSICS_OFFERING.id,
  subjectOffering: PHYSICS_OFFERING,
  teacher: {
    id: '550e8400-e29b-41d4-a716-446655440010',
    email: 'teacher@mo3afer.com',
    displayName: 'أستاذ حسن محمود',
    avatarUrl: null,
  },
  teacherApprovedCoursesCount: 1,
  sectionsCount: 1,
  lecturesCount: 2,
  unpublishedLecturesCount: 0,
  submittedAt: '2026-12-15T09:00:00.000Z',
  reviewedAt: null,
  rejectionReason: null,
  adminApprovedAt: null,
  publishedAt: null,
  unpublishedAt: null,
  unpublishedByRole: null,
  unpublishReason: null,
  createdAt: '2026-12-14T09:00:00.000Z',
  updatedAt: '2026-12-15T09:00:00.000Z',
};

const IN_REVIEW_DETAIL: AdminCourseDetail = {
  ...IN_REVIEW_SUMMARY,
  reviewedBy: null,
  adminApprovedBy: null,
  unpublishedBy: null,
  sections: BASE_SECTIONS,
};

const ADMIN_ACTOR = {
  id: '550e8400-e29b-41d4-a716-446655440099',
  email: 'admin@mo3afer.com',
  displayName: 'مسؤول المنصة',
};

describe('AdminCoursesWorkspace & AdminShellView integration', () => {
  const messages = getMessages('ar');
  const copy = messages.adminCourses;

  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('switches status tabs with counts and approves an IN_REVIEW Course into PUBLISHED', async () => {
    const publishedSummary: AdminCourseSummary = {
      ...IN_REVIEW_SUMMARY,
      status: 'PUBLISHED',
      teacherApprovedCoursesCount: 2,
      reviewedAt: '2026-12-15T10:00:00.000Z',
      adminApprovedAt: '2026-12-15T10:00:00.000Z',
      publishedAt: '2026-12-15T10:00:00.000Z',
    };
    const publishedDetail: AdminCourseDetail = {
      ...IN_REVIEW_DETAIL,
      ...publishedSummary,
      reviewedBy: ADMIN_ACTOR,
      adminApprovedBy: ADMIN_ACTOR,
      updatedAt: '2026-12-15T10:00:00.000Z',
    };

    mockFetchAdminCourses
      .mockResolvedValueOnce({
        ok: true,
        data: {
          courses: [IN_REVIEW_SUMMARY],
          counts: BASE_COUNTS,
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          courses: [publishedSummary],
          counts: BASE_COUNTS,
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          courses: [],
          counts: { ...BASE_COUNTS, inReview: 1, published: 2 },
        },
      });
    mockFetchAdminCourseDetail.mockResolvedValueOnce({
      ok: true,
      data: { course: IN_REVIEW_DETAIL },
    });
    mockApproveAdminCourse.mockResolvedValueOnce({
      ok: true,
      data: { course: publishedDetail },
    });

    render(<AdminCoursesWorkspace messages={messages} />);

    expect(
      await screen.findByText(IN_REVIEW_SUMMARY.title),
    ).toBeInTheDocument();
    expect(screen.getByText(/1\s*\/\s*3/)).toBeInTheDocument();

    // Switch to PUBLISHED tab and verify filtered fetch
    fireEvent.click(
      screen.getByRole('tab', {
        name: new RegExp(`^${copy.tabs.PUBLISHED}(?:\\s|$)`),
      }),
    );
    await waitFor(() => {
      expect(mockFetchAdminCourses).toHaveBeenCalledWith(
        { status: 'PUBLISHED' },
        { baseUrl: undefined },
      );
    });

    // Open Course detail and approve
    fireEvent.click(
      await screen.findByRole('button', { name: copy.queue.openDetailCta }),
    );
    expect(
      await screen.findByRole('heading', { name: copy.detail.outlineHeading }),
    ).toBeInTheDocument();
    expect(screen.getByText(FREE_LECTURE.title)).toBeInTheDocument();
    expect(screen.getByText(PAID_LECTURE.title)).toBeInTheDocument();
    expect(screen.getByText('35')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: copy.actions.approveCta }),
    );

    await waitFor(() => {
      expect(mockApproveAdminCourse).toHaveBeenCalledWith(COURSE_ID, {
        baseUrl: undefined,
      });
    });
    expect(
      await screen.findByText(copy.notices.approvedSuccess),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: copy.detail.openPublicPageCta }),
    ).toHaveAttribute('href', `/courses/${COURSE_ID}`);
  });

  it('requires a non-empty rejection reason client-side before rejecting an IN_REVIEW Course', async () => {
    const reason = 'يرجى إضافة أهداف الوحدة الأولى بوضوح.';
    const rejectedDetail: AdminCourseDetail = {
      ...IN_REVIEW_DETAIL,
      status: 'REJECTED',
      reviewedAt: '2026-12-15T10:15:00.000Z',
      reviewedBy: ADMIN_ACTOR,
      rejectionReason: reason,
      updatedAt: '2026-12-15T10:15:00.000Z',
    };

    mockFetchAdminCourses
      .mockResolvedValueOnce({
        ok: true,
        data: { courses: [IN_REVIEW_SUMMARY], counts: BASE_COUNTS },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          courses: [],
          counts: { ...BASE_COUNTS, inReview: 1, rejected: 2 },
        },
      });
    mockFetchAdminCourseDetail.mockResolvedValueOnce({
      ok: true,
      data: { course: IN_REVIEW_DETAIL },
    });
    mockRejectAdminCourse.mockResolvedValueOnce({
      ok: true,
      data: { course: rejectedDetail },
    });

    render(<AdminCoursesWorkspace messages={messages} />);

    fireEvent.click(
      await screen.findByRole('button', { name: copy.queue.openDetailCta }),
    );
    await screen.findByRole('button', { name: copy.actions.rejectCta });

    // Blank rejection fails validation inline without hitting API
    fireEvent.click(
      screen.getByRole('button', { name: copy.actions.rejectCta }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      copy.errors.rejectionReasonRequired,
    );
    expect(mockRejectAdminCourse).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(copy.actions.rejectionReasonLabel), {
      target: { value: `  ${reason}  ` },
    });
    fireEvent.click(
      screen.getByRole('button', { name: copy.actions.rejectCta }),
    );

    await waitFor(() => {
      expect(mockRejectAdminCourse).toHaveBeenCalledWith(
        COURSE_ID,
        { reason },
        { baseUrl: undefined },
      );
    });
    expect(
      await screen.findByText(copy.notices.rejectedSuccess),
    ).toBeInTheDocument();
  });

  it('unpublishes and republishes a Course as Admin and moderates individual Lectures', async () => {
    const publishedDetail: AdminCourseDetail = {
      ...IN_REVIEW_DETAIL,
      status: 'PUBLISHED',
      adminApprovedAt: '2026-12-15T09:30:00.000Z',
      publishedAt: '2026-12-15T09:30:00.000Z',
      adminApprovedBy: ADMIN_ACTOR,
    };
    const lectureUnpublishedDetail: AdminCourseDetail = {
      ...publishedDetail,
      unpublishedLecturesCount: 1,
      updatedAt: '2026-12-15T10:30:00.000Z',
      sections: [
        {
          ...BASE_SECTIONS[0]!,
          lectures: [
            {
              ...FREE_LECTURE,
              isPublished: false,
              unpublishedAt: '2026-12-15T10:30:00.000Z',
              unpublishReason: 'يحتاج إلى مراجعة صوتية',
            },
            PAID_LECTURE,
          ],
        },
      ],
    };
    const lectureRepublishedDetail: AdminCourseDetail = {
      ...publishedDetail,
      updatedAt: '2026-12-15T10:40:00.000Z',
    };
    const courseUnpublishedDetail: AdminCourseDetail = {
      ...publishedDetail,
      status: 'UNPUBLISHED',
      unpublishedAt: '2026-12-15T11:00:00.000Z',
      unpublishedByRole: 'ADMIN',
      unpublishedBy: ADMIN_ACTOR,
      unpublishReason: 'إيقاف مؤقت لتحديث المنهج',
      updatedAt: '2026-12-15T11:00:00.000Z',
    };
    const courseRepublishedDetail: AdminCourseDetail = {
      ...publishedDetail,
      updatedAt: '2026-12-15T11:10:00.000Z',
    };

    mockFetchAdminCourses.mockResolvedValue({
      ok: true,
      data: { courses: [IN_REVIEW_SUMMARY], counts: BASE_COUNTS },
    });
    mockFetchAdminCourseDetail.mockResolvedValueOnce({
      ok: true,
      data: { course: publishedDetail },
    });
    mockUnpublishAdminCourseLecture.mockResolvedValueOnce({
      ok: true,
      data: { course: lectureUnpublishedDetail },
    });
    mockRepublishAdminCourseLecture.mockResolvedValueOnce({
      ok: true,
      data: { course: lectureRepublishedDetail },
    });
    mockUnpublishAdminCourse.mockResolvedValueOnce({
      ok: true,
      data: { course: courseUnpublishedDetail },
    });
    mockRepublishAdminCourse.mockResolvedValueOnce({
      ok: true,
      data: { course: courseRepublishedDetail },
    });

    render(<AdminCoursesWorkspace messages={messages} />);

    fireEvent.click(
      await screen.findByRole('button', { name: copy.queue.openDetailCta }),
    );
    await screen.findByRole('button', { name: copy.actions.unpublishCta });

    // Unpublish individual Lecture with reason
    fireEvent.change(
      screen.getByLabelText(
        `${copy.detail.unpublishReasonPlaceholder}: ${FREE_LECTURE.title}`,
      ),
      { target: { value: 'يحتاج إلى مراجعة صوتية' } },
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: `${copy.detail.unpublishLectureCta}: ${FREE_LECTURE.title}`,
      }),
    );

    await waitFor(() => {
      expect(mockUnpublishAdminCourseLecture).toHaveBeenCalledWith(
        COURSE_ID,
        LECTURE_1_ID,
        { reason: 'يحتاج إلى مراجعة صوتية' },
        { baseUrl: undefined },
      );
    });
    expect(
      await screen.findByText(copy.notices.lectureUnpublishedSuccess),
    ).toBeInTheDocument();
    expect(screen.getByText(/يحتاج إلى مراجعة صوتية/)).toBeInTheDocument();

    // Republish individual Lecture
    fireEvent.click(
      screen.getByRole('button', {
        name: `${copy.detail.republishLectureCta}: ${FREE_LECTURE.title}`,
      }),
    );
    await waitFor(() => {
      expect(mockRepublishAdminCourseLecture).toHaveBeenCalledWith(
        COURSE_ID,
        LECTURE_1_ID,
        { baseUrl: undefined },
      );
    });
    expect(
      await screen.findByText(copy.notices.lectureRepublishedSuccess),
    ).toBeInTheDocument();

    // Unpublish whole Course with reason
    fireEvent.change(screen.getByLabelText(copy.actions.unpublishReasonLabel), {
      target: { value: 'إيقاف مؤقت لتحديث المنهج' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: copy.actions.unpublishCta }),
    );

    await waitFor(() => {
      expect(mockUnpublishAdminCourse).toHaveBeenCalledWith(
        COURSE_ID,
        { reason: 'إيقاف مؤقت لتحديث المنهج' },
        { baseUrl: undefined },
      );
    });
    expect(
      await screen.findByText(copy.notices.unpublishedSuccess),
    ).toBeInTheDocument();

    // Republish Course
    fireEvent.click(
      screen.getByRole('button', { name: copy.actions.republishCta }),
    );
    await waitFor(() => {
      expect(mockRepublishAdminCourse).toHaveBeenCalledWith(COURSE_ID, {
        baseUrl: undefined,
      });
    });
    expect(
      await screen.findByText(copy.notices.republishedSuccess),
    ).toBeInTheDocument();
  });

  it('mounts AdminCoursesWorkspace when AdminShellView opens with initialSection=courses', async () => {
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        ...ADMIN_ACTOR,
        avatarUrl: null,
        role: 'ADMIN',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
    });
    mockFetchAdminCourses.mockResolvedValueOnce({
      ok: true,
      data: { courses: [IN_REVIEW_SUMMARY], counts: BASE_COUNTS },
    });

    render(<AdminShellView messages={messages} initialSection="courses" />);

    expect(
      await screen.findByRole('heading', {
        name: new RegExp(copy.sectionTitle),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: messages.adminShell.tabs.courses }),
    ).toHaveAttribute('aria-selected', 'true');
  });
});
