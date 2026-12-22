import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AdminTeacherApplicationDetail,
  AdminTeacherApplicationSummary,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import { AdminShellView } from './AdminShellView';
import { AdminTeacherApplicationsWorkspace } from './AdminTeacherApplicationsWorkspace';

const mockReplace = vi.fn();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();

const mockFetchAdminTeacherApplications = vi.fn();
const mockFetchAdminTeacherApplicationDetail = vi.fn();
const mockApproveAdminTeacherApplication = vi.fn();
const mockRejectAdminTeacherApplication = vi.fn();

const mockFetchAdminGrades = vi.fn();
const mockFetchAdminTracks = vi.fn();
const mockFetchAdminSubjects = vi.fn();
const mockFetchAdminSubjectOfferings = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/admin-teacher-applications', () => ({
  fetchAdminTeacherApplications: (...args: unknown[]) =>
    mockFetchAdminTeacherApplications(...args),
  fetchAdminTeacherApplicationDetail: (...args: unknown[]) =>
    mockFetchAdminTeacherApplicationDetail(...args),
  approveAdminTeacherApplication: (...args: unknown[]) =>
    mockApproveAdminTeacherApplication(...args),
  rejectAdminTeacherApplication: (...args: unknown[]) =>
    mockRejectAdminTeacherApplication(...args),
  getAdminNationalIdDownloadUrl: (appId: string, baseUrl?: string) =>
    `${baseUrl ?? 'http://localhost:3000'}/admin/teacher-applications/${appId}/national-id`,
}));

vi.mock('@/lib/api/admin-catalog', () => ({
  fetchAdminGrades: (...args: unknown[]) => mockFetchAdminGrades(...args),
  fetchAdminTracks: (...args: unknown[]) => mockFetchAdminTracks(...args),
  fetchAdminSubjects: (...args: unknown[]) => mockFetchAdminSubjects(...args),
  fetchAdminSubjectOfferings: (...args: unknown[]) =>
    mockFetchAdminSubjectOfferings(...args),
}));

const APP_ID = '550e8400-e29b-41d4-a716-446655440010';
const PHYSICS_ID = '30000000-0000-4000-8000-000000000001';
const CHEMISTRY_ID = '30000000-0000-4000-8000-000000000002';
const STALE_ID = '30000000-0000-4000-8000-000000000099';
const GRADE_2_ID = '10000000-0000-4000-8000-000000000002';
const GRADE_3_ID = '10000000-0000-4000-8000-000000000003';

const submittedSummary: AdminTeacherApplicationSummary = {
  id: APP_ID,
  status: 'SUBMITTED',
  applicant: {
    id: '550e8400-e29b-41d4-a716-446655440020',
    email: 'applicant@mo3afer.com',
    displayName: 'أستاذ كريم منصور',
    avatarUrl: null,
  },
  phone: '+201012345678',
  phoneVerified: false,
  yearsOfExperience: 8,
  requestedSelectionsCount: 3,
  grantedPermissionsCount: 0,
  hasNationalIdDocument: true,
  submittedAt: '2026-12-12T10:00:00.000Z',
  reviewedAt: null,
  rejectionReason: null,
  createdAt: '2026-12-12T09:00:00.000Z',
  updatedAt: '2026-12-12T10:00:00.000Z',
};

const submittedDetail: AdminTeacherApplicationDetail = {
  submissionNumber: 2,
  id: APP_ID,
  status: 'SUBMITTED',
  applicant: submittedSummary.applicant,
  phone: '+201012345678',
  phoneVerified: false,
  phoneVerifiedAt: null,
  yearsOfExperience: 8,
  sampleVideoUrl: 'https://www.youtube.com/watch?v=physics-sample',
  nationalIdDocument: {
    fileName: 'national-id.png',
    mimeType: 'image/png',
    sizeBytes: 204800,
    uploadedAt: '2026-12-12T09:30:00.000Z',
  },
  requestedSelections: [
    {
      subjectId: PHYSICS_ID,
      gradeId: GRADE_3_ID,
      subject: {
        id: PHYSICS_ID,
        slug: 'physics',
        nameAr: 'الفيزياء',
        sortOrder: 1,
      },
      grade: {
        id: GRADE_3_ID,
        slug: 'secondary-3',
        nameAr: 'الصف الثالث الثانوي',
        sortOrder: 3,
      },
      isCatalogValid: true,
    },
    {
      subjectId: CHEMISTRY_ID,
      gradeId: GRADE_2_ID,
      subject: {
        id: CHEMISTRY_ID,
        slug: 'chemistry',
        nameAr: 'الكيمياء',
        sortOrder: 2,
      },
      grade: {
        id: GRADE_2_ID,
        slug: 'secondary-2',
        nameAr: 'الصف الثاني الثانوي',
        sortOrder: 2,
      },
      isCatalogValid: true,
    },
    {
      subjectId: STALE_ID,
      gradeId: GRADE_2_ID,
      subject: {
        id: STALE_ID,
        slug: 'old-subject',
        nameAr: 'مادة قديمة',
        sortOrder: 9,
      },
      grade: {
        id: GRADE_2_ID,
        slug: 'secondary-2',
        nameAr: 'الصف الثاني الثانوي',
        sortOrder: 2,
      },
      isCatalogValid: false,
    },
  ],
  submittedAt: '2026-12-12T10:00:00.000Z',
  reviewedAt: null,
  reviewedBy: null,
  rejectionReason: null,
  grantedPermissions: [],
  createdAt: '2026-12-12T09:00:00.000Z',
  updatedAt: '2026-12-12T10:00:00.000Z',
};

describe('AdminTeacherApplicationsWorkspace & AdminShellView integration', () => {
  const messages = getMessages('ar');

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchAdminGrades.mockResolvedValue({ ok: true, data: { grades: [] } });
    mockFetchAdminTracks.mockResolvedValue({ ok: true, data: { tracks: [] } });
    mockFetchAdminSubjects.mockResolvedValue({
      ok: true,
      data: { subjects: [] },
    });
    mockFetchAdminSubjectOfferings.mockResolvedValue({
      ok: true,
      data: { offerings: [] },
    });
  });

  it('requires manual phone check and at least one permission, approves selected Teaching Permissions, and refreshes queue', async () => {
    const approvedDetail: AdminTeacherApplicationDetail = {
      ...submittedDetail,
      status: 'APPROVED',
      phoneVerified: true,
      phoneVerifiedAt: '2026-12-12T12:00:00.000Z',
      reviewedAt: '2026-12-12T12:00:00.000Z',
      reviewedBy: {
        id: '550e8400-e29b-41d4-a716-446655440099',
        email: 'admin@mo3afer.com',
        displayName: 'مسؤول المنصة',
      },
      grantedPermissions: [
        {
          id: '60000000-0000-4000-8000-000000000001',
          subjectId: PHYSICS_ID,
          gradeId: GRADE_3_ID,
          subject: submittedDetail.requestedSelections[0]!.subject,
          grade: submittedDetail.requestedSelections[0]!.grade,
          grantedAt: '2026-12-12T12:00:00.000Z',
        },
      ],
    };

    mockFetchAdminTeacherApplications
      .mockResolvedValueOnce({
        ok: true,
        data: {
          applications: [submittedSummary],
          counts: { submitted: 1, approved: 0, rejected: 0 },
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          applications: [],
          counts: { submitted: 0, approved: 1, rejected: 0 },
        },
      });
    mockFetchAdminTeacherApplicationDetail.mockResolvedValueOnce({
      ok: true,
      data: { application: submittedDetail },
    });
    mockApproveAdminTeacherApplication.mockResolvedValueOnce({
      ok: true,
      data: { application: approvedDetail },
    });

    render(<AdminTeacherApplicationsWorkspace messages={messages} />);

    // Queue shows submitted applicant; click to inspect detail & private evidence
    expect(await screen.findByText('أستاذ كريم منصور')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(messages.adminTeacherApplications.queue.openDetailCta),
      }),
    );

    const evidenceLink = await screen.findByRole('link', {
      name: messages.adminTeacherApplications.detail.openEvidenceCta,
    });
    expect(evidenceLink).toHaveAttribute(
      'href',
      `http://localhost:3000/admin/teacher-applications/${APP_ID}/national-id`,
    );
    expect(
      screen.getByText(
        messages.adminTeacherApplications.detail.staleSelectionBadge,
      ),
    ).toBeInTheDocument();

    // Trying to approve before manual phone check fails inline
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.adminTeacherApplications.reviewForm.approveCta,
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      messages.adminTeacherApplications.errors.phoneCheckRequired,
    );
    expect(mockApproveAdminTeacherApplication).not.toHaveBeenCalled();

    // Check phone verification, uncheck Chemistry (grant Physics only), and approve
    fireEvent.click(
      screen.getByLabelText(
        messages.adminTeacherApplications.reviewForm.phoneVerifyLabel,
      ),
    );
    const chemistryCheckbox = screen.getByRole('checkbox', {
      name: /الكيمياء/,
    });
    fireEvent.click(chemistryCheckbox);

    fireEvent.click(
      screen.getByRole('button', {
        name: messages.adminTeacherApplications.reviewForm.approveCta,
      }),
    );

    await waitFor(() => {
      expect(mockApproveAdminTeacherApplication).toHaveBeenCalledWith(
        APP_ID,
        {
          submissionNumber: 2,
          phoneVerified: true,
          permissions: [{ subjectId: PHYSICS_ID, gradeId: GRADE_3_ID }],
        },
        { baseUrl: undefined },
      );
    });

    expect(
      await screen.findByText(
        messages.adminTeacherApplications.notices.approvedSuccess,
      ),
    ).toBeInTheDocument();
  });

  it('validates rejection reason inline and submits Admin rejection', async () => {
    const rejectedDetail: AdminTeacherApplicationDetail = {
      ...submittedDetail,
      status: 'REJECTED',
      reviewedAt: '2026-12-12T12:15:00.000Z',
      rejectionReason: 'يرجى توضيح صورة البطاقة الشخصية.',
    };

    mockFetchAdminTeacherApplications
      .mockResolvedValueOnce({
        ok: true,
        data: {
          applications: [submittedSummary],
          counts: { submitted: 1, approved: 0, rejected: 0 },
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          applications: [],
          counts: { submitted: 0, approved: 0, rejected: 1 },
        },
      });
    mockFetchAdminTeacherApplicationDetail.mockResolvedValueOnce({
      ok: true,
      data: { application: submittedDetail },
    });
    mockRejectAdminTeacherApplication.mockResolvedValueOnce({
      ok: true,
      data: { application: rejectedDetail },
    });

    render(<AdminTeacherApplicationsWorkspace messages={messages} />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: new RegExp(messages.adminTeacherApplications.queue.openDetailCta),
      }),
    );

    await screen.findByLabelText(
      messages.adminTeacherApplications.reviewForm.rejectionReasonLabel,
    );

    // Reject with empty reason fails inline
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.adminTeacherApplications.reviewForm.rejectCta,
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      messages.adminTeacherApplications.errors.rejectionReasonRequired,
    );
    expect(mockRejectAdminTeacherApplication).not.toHaveBeenCalled();

    fireEvent.change(
      screen.getByLabelText(
        messages.adminTeacherApplications.reviewForm.rejectionReasonLabel,
      ),
      { target: { value: '  يرجى توضيح صورة البطاقة الشخصية.  ' } },
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.adminTeacherApplications.reviewForm.rejectCta,
      }),
    );

    await waitFor(() => {
      expect(mockRejectAdminTeacherApplication).toHaveBeenCalledWith(
        APP_ID,
        { submissionNumber: 2, reason: 'يرجى توضيح صورة البطاقة الشخصية.' },
        { baseUrl: undefined },
      );
    });
    expect(
      await screen.findByText(
        messages.adminTeacherApplications.notices.rejectedSuccess,
      ),
    ).toBeInTheDocument();
  });

  it('mounts Teacher Applications review section when AdminShellView opens with initialSection=teacherApplications', async () => {
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440099',
        email: 'admin@mo3afer.com',
        displayName: 'مسؤول المنصة',
        avatarUrl: null,
        role: 'ADMIN',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
    });
    mockFetchAdminTeacherApplications.mockResolvedValueOnce({
      ok: true,
      data: {
        applications: [submittedSummary],
        counts: { submitted: 1, approved: 0, rejected: 0 },
      },
    });

    render(
      <AdminShellView
        messages={messages}
        initialSection="teacherApplications"
      />,
    );

    expect(
      await screen.findByRole('heading', {
        name: new RegExp(messages.adminTeacherApplications.sectionTitle),
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText('أستاذ كريم منصور')).toBeInTheDocument();
  });
});
