import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AdminApprovedTeacherSummary,
  AdminTeacherApplicationDetail,
  AdminTeacherApplicationSummary,
  TeachingCatalogResponse,
  TeachingPermissionItem,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import { AdminShellView } from './AdminShellView';
import { AdminTeachingPermissionsWorkspace } from './AdminTeachingPermissionsWorkspace';

const mockReplace = vi.fn();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();

const mockFetchAdminApprovedTeachers = vi.fn();
const mockFetchAdminTeacherPermissions = vi.fn();
const mockGrantAdminTeacherPermission = vi.fn();
const mockRevokeAdminTeacherPermission = vi.fn();
const mockFetchTeachingCatalog = vi.fn();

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

vi.mock('@/lib/api/admin-teaching-permissions', () => ({
  fetchAdminApprovedTeachers: (...args: unknown[]) =>
    mockFetchAdminApprovedTeachers(...args),
  fetchAdminTeacherPermissions: (...args: unknown[]) =>
    mockFetchAdminTeacherPermissions(...args),
  grantAdminTeacherPermission: (...args: unknown[]) =>
    mockGrantAdminTeacherPermission(...args),
  revokeAdminTeacherPermission: (...args: unknown[]) =>
    mockRevokeAdminTeacherPermission(...args),
}));

vi.mock('@/lib/api/teacher-application', () => ({
  fetchTeachingCatalog: (...args: unknown[]) =>
    mockFetchTeachingCatalog(...args),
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

const TEACHER_ID = '550e8400-e29b-41d4-a716-446655440010';
const APP_ID = '550e8400-e29b-41d4-a716-446655440011';
const PHYSICS_ID = '30000000-0000-4000-8000-000000000001';
const CHEMISTRY_ID = '30000000-0000-4000-8000-000000000002';
const GRADE_2_ID = '10000000-0000-4000-8000-000000000002';
const GRADE_3_ID = '10000000-0000-4000-8000-000000000003';
const PERM_PHYSICS_ID = '60000000-0000-4000-8000-000000000001';
const PERM_CHEMISTRY_ID = '60000000-0000-4000-8000-000000000002';

const physicsSubject = {
  id: PHYSICS_ID,
  slug: 'physics',
  nameAr: 'الفيزياء',
  sortOrder: 1,
};

const chemistrySubject = {
  id: CHEMISTRY_ID,
  slug: 'chemistry',
  nameAr: 'الكيمياء',
  sortOrder: 2,
};

const grade2 = {
  id: GRADE_2_ID,
  slug: 'secondary-2',
  nameAr: 'الصف الثاني الثانوي',
  sortOrder: 2,
};

const grade3 = {
  id: GRADE_3_ID,
  slug: 'secondary-3',
  nameAr: 'الصف الثالث الثانوي',
  sortOrder: 3,
};

const sampleTeacher: AdminApprovedTeacherSummary = {
  id: TEACHER_ID,
  email: 'teacher@mo3afer.com',
  displayName: 'أستاذ حسن',
  avatarUrl: null,
  phone: '+201055556666',
  approvedAt: '2026-12-12T12:00:00.000Z',
  permissionsCount: 1,
};

const secondTeacher: AdminApprovedTeacherSummary = {
  ...sampleTeacher,
  id: '550e8400-e29b-41d4-a716-446655440012',
  displayName: 'أستاذة سارة',
  email: 'sara@mo3afer.com',
  permissionsCount: 0,
};

const physicsPermission: TeachingPermissionItem = {
  id: PERM_PHYSICS_ID,
  subjectId: PHYSICS_ID,
  gradeId: GRADE_3_ID,
  subject: physicsSubject,
  grade: grade3,
  grantedAt: '2026-12-12T12:00:00.000Z',
};

const chemistryPermission: TeachingPermissionItem = {
  id: PERM_CHEMISTRY_ID,
  subjectId: CHEMISTRY_ID,
  gradeId: GRADE_2_ID,
  subject: chemistrySubject,
  grade: grade2,
  grantedAt: '2026-12-12T13:00:00.000Z',
};

const sampleCatalog: TeachingCatalogResponse = {
  grades: [
    { ...grade2, subjects: [chemistrySubject] },
    { ...grade3, subjects: [physicsSubject, chemistrySubject] },
  ],
};

describe('AdminTeachingPermissionsWorkspace & AdminShellView integration', () => {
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

  it.each([
    {
      ok: true,
      data: { teacher: sampleTeacher, permissions: [physicsPermission] },
    },
    { ok: false, status: 500 },
  ])(
    'keeps the last selected teacher when an earlier request finishes late (ok=$ok)',
    async (lateResult) => {
      const copy = messages.adminTeachingPermissions;
      const first = Promise.withResolvers<typeof lateResult>();
      mockFetchAdminApprovedTeachers.mockResolvedValueOnce({
        ok: true,
        data: { teachers: [sampleTeacher, secondTeacher] },
      });
      mockFetchTeachingCatalog.mockResolvedValueOnce({
        ok: true,
        data: sampleCatalog,
      });
      mockFetchAdminTeacherPermissions
        .mockReturnValueOnce(first.promise)
        .mockResolvedValueOnce({
          ok: true,
          data: { teacher: secondTeacher, permissions: [] },
        });

      render(<AdminTeachingPermissionsWorkspace messages={messages} />);
      const manage = await screen.findAllByRole('button', {
        name: copy.teacherList.manageCta,
      });
      fireEvent.click(manage[0]!);
      fireEvent.click(manage[1]!);
      expect(
        await screen.findByText(copy.detail.emptyPermissions),
      ).toBeInTheDocument();

      await act(async () => first.resolve(lateResult));
      expect(
        screen.queryByText(copy.detail.emptyPermissions),
      ).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('loads approved teachers and catalog, prevents selecting already-granted pairs, grants a new permission, and surfaces 409 conflict inline', async () => {
    mockFetchAdminApprovedTeachers.mockResolvedValueOnce({
      ok: true,
      data: { teachers: [sampleTeacher] },
    });
    mockFetchTeachingCatalog.mockResolvedValueOnce({
      ok: true,
      data: sampleCatalog,
    });
    mockFetchAdminTeacherPermissions.mockResolvedValueOnce({
      ok: true,
      data: {
        teacher: sampleTeacher,
        permissions: [physicsPermission],
      },
    });
    mockGrantAdminTeacherPermission
      .mockResolvedValueOnce({
        ok: true,
        data: {
          permission: chemistryPermission,
          permissions: [chemistryPermission, physicsPermission],
        },
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        code: 'TEACHING_PERMISSION_ALREADY_EXISTS',
        message: 'يمتلك المعلم هذه الصلاحية لهذه المادة والصف بالفعل.',
      });

    render(<AdminTeachingPermissionsWorkspace messages={messages} />);

    expect(await screen.findByText('أستاذ حسن')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(
          messages.adminTeachingPermissions.teacherList.manageCta,
        ),
      }),
    );

    const activePermissionsHeading = await screen.findByRole('heading', {
      name: new RegExp(
        messages.adminTeachingPermissions.detail.activePermissionsHeading,
      ),
    });
    expect(activePermissionsHeading).toBeInTheDocument();

    const activePermissionsSection =
      activePermissionsHeading.closest('section')!;
    expect(
      within(activePermissionsSection).getByText('الفيزياء'),
    ).toBeInTheDocument();
    expect(
      within(activePermissionsSection).getByText('الصف الثالث الثانوي'),
    ).toBeInTheDocument();

    // Selecting Grade 3 disables Physics (already granted) while leaving Chemistry selectable
    const gradeSelect = screen.getByLabelText(
      messages.adminTeachingPermissions.grantForm.gradeLabel,
    );
    const subjectSelect = screen.getByLabelText(
      messages.adminTeachingPermissions.grantForm.subjectLabel,
    );

    fireEvent.change(gradeSelect, { target: { value: GRADE_3_ID } });
    const physicsOption = within(subjectSelect).getByRole('option', {
      name: new RegExp('الفيزياء'),
    }) as HTMLOptionElement;
    expect(physicsOption.disabled).toBe(true);
    expect(physicsOption.textContent).toContain(
      messages.adminTeachingPermissions.grantForm.alreadyGrantedTag,
    );

    // Select Grade 2 + Chemistry -> grants new permission without touching Physics
    fireEvent.change(gradeSelect, { target: { value: GRADE_2_ID } });
    fireEvent.change(subjectSelect, { target: { value: CHEMISTRY_ID } });
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.adminTeachingPermissions.grantForm.submitCta,
      }),
    );

    await waitFor(() => {
      expect(mockGrantAdminTeacherPermission).toHaveBeenCalledWith(
        TEACHER_ID,
        { subjectId: CHEMISTRY_ID, gradeId: GRADE_2_ID },
        { baseUrl: undefined },
      );
    });

    expect(
      await screen.findByText(
        messages.adminTeachingPermissions.notices.grantedSuccess,
      ),
    ).toBeInTheDocument();
    expect(
      within(activePermissionsSection).getByText('الكيمياء'),
    ).toBeInTheDocument();
    expect(
      within(activePermissionsSection).getByText('الفيزياء'),
    ).toBeInTheDocument();

    // Verify 409 server error surfaces inline in role="alert"
    fireEvent.change(gradeSelect, { target: { value: GRADE_3_ID } });
    fireEvent.change(subjectSelect, { target: { value: CHEMISTRY_ID } });
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.adminTeachingPermissions.grantForm.submitCta,
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'يمتلك المعلم هذه الصلاحية لهذه المادة والصف بالفعل.',
    );
  });

  it('uses an inline two-step revoke confirmation, cancels cleanly, removes only the revoked permission, and shows empty state when last permission is revoked', async () => {
    mockFetchAdminApprovedTeachers.mockResolvedValueOnce({
      ok: true,
      data: {
        teachers: [{ ...sampleTeacher, permissionsCount: 2 }, secondTeacher],
      },
    });
    mockFetchTeachingCatalog.mockResolvedValueOnce({
      ok: true,
      data: sampleCatalog,
    });
    mockFetchAdminTeacherPermissions.mockResolvedValueOnce({
      ok: true,
      data: {
        teacher: { ...sampleTeacher, permissionsCount: 2 },
        permissions: [chemistryPermission, physicsPermission],
      },
    });
    const pendingRevoke = Promise.withResolvers();
    mockRevokeAdminTeacherPermission
      .mockReturnValueOnce(pendingRevoke.promise)
      .mockResolvedValueOnce({
        ok: true,
        data: {
          revokedPermissionId: PERM_PHYSICS_ID,
          permissions: [],
        },
      });

    render(<AdminTeachingPermissionsWorkspace messages={messages} />);

    const manage = await screen.findAllByRole('button', {
      name: messages.adminTeachingPermissions.teacherList.manageCta,
    });
    fireEvent.click(manage[0]!);

    const activePermissionsSection = (
      await screen.findByRole('heading', {
        name: new RegExp(
          messages.adminTeachingPermissions.detail.activePermissionsHeading,
        ),
      })
    ).closest('section')!;

    // Cancel inline confirmation leaves permission intact
    const revokeButtons = within(activePermissionsSection).getAllByRole(
      'button',
      { name: messages.adminTeachingPermissions.revoke.revokeCta },
    );
    fireEvent.click(revokeButtons[0]!);
    expect(
      screen.getByText(
        messages.adminTeachingPermissions.revoke.confirmRevokeLabel,
      ),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.adminTeachingPermissions.revoke.cancelCta,
      }),
    );
    expect(mockRevokeAdminTeacherPermission).not.toHaveBeenCalled();

    // Confirm revocation of Chemistry only
    fireEvent.click(
      within(activePermissionsSection).getAllByRole('button', {
        name: messages.adminTeachingPermissions.revoke.revokeCta,
      })[0]!,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.adminTeachingPermissions.revoke.confirmRevokeAction,
      }),
    );

    expect(mockRevokeAdminTeacherPermission).toHaveBeenCalledWith(
      TEACHER_ID,
      PERM_CHEMISTRY_ID,
      { baseUrl: undefined },
    );
    expect(manage[0]).toBeDisabled();
    expect(manage[1]).toBeDisabled();
    await act(async () => {
      pendingRevoke.resolve({
        ok: true,
        data: {
          revokedPermissionId: PERM_CHEMISTRY_ID,
          permissions: [physicsPermission],
        },
      });
    });
    expect(manage[0]).toBeEnabled();
    expect(manage[1]).toBeEnabled();

    expect(
      await screen.findByText(
        messages.adminTeachingPermissions.notices.revokedSuccess,
      ),
    ).toBeInTheDocument();
    expect(
      within(activePermissionsSection).queryByText('الكيمياء'),
    ).not.toBeInTheDocument();
    expect(
      within(activePermissionsSection).getByText('الفيزياء'),
    ).toBeInTheDocument();

    // Revoke final permission -> shows empty state
    fireEvent.click(
      within(activePermissionsSection).getByRole('button', {
        name: messages.adminTeachingPermissions.revoke.revokeCta,
      }),
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.adminTeachingPermissions.revoke.confirmRevokeAction,
      }),
    );

    expect(
      await screen.findByText(
        messages.adminTeachingPermissions.detail.emptyPermissions,
      ),
    ).toBeInTheDocument();
  });

  it('integrates into AdminShellView tab and opens pre-selected teacher from an approved application shortcut', async () => {
    const approvedSummary: AdminTeacherApplicationSummary = {
      id: APP_ID,
      status: 'APPROVED',
      applicant: {
        id: TEACHER_ID,
        email: sampleTeacher.email,
        displayName: sampleTeacher.displayName,
        avatarUrl: null,
      },
      phone: sampleTeacher.phone,
      phoneVerified: true,
      yearsOfExperience: 7,
      requestedSelectionsCount: 1,
      grantedPermissionsCount: 1,
      hasNationalIdDocument: true,
      submittedAt: '2026-12-12T10:00:00.000Z',
      reviewedAt: '2026-12-12T12:00:00.000Z',
      rejectionReason: null,
      createdAt: '2026-12-12T09:00:00.000Z',
      updatedAt: '2026-12-12T12:00:00.000Z',
    };
    const approvedDetail: AdminTeacherApplicationDetail = {
      submissionNumber: 1,
      id: APP_ID,
      status: 'APPROVED',
      applicant: approvedSummary.applicant,
      phone: sampleTeacher.phone,
      phoneVerified: true,
      phoneVerifiedAt: '2026-12-12T12:00:00.000Z',
      yearsOfExperience: 7,
      sampleVideoUrl: 'https://www.youtube.com/watch?v=demo15',
      nationalIdDocument: null,
      requestedSelections: [],
      submittedAt: '2026-12-12T10:00:00.000Z',
      reviewedAt: '2026-12-12T12:00:00.000Z',
      reviewedBy: null,
      rejectionReason: null,
      grantedPermissions: [physicsPermission],
      createdAt: '2026-12-12T09:00:00.000Z',
      updatedAt: '2026-12-12T12:00:00.000Z',
    };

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
    mockFetchAdminTeacherApplications.mockResolvedValue({
      ok: true,
      data: {
        applications: [approvedSummary],
        counts: { submitted: 0, approved: 1, rejected: 0 },
      },
    });
    mockFetchAdminTeacherApplicationDetail.mockResolvedValueOnce({
      ok: true,
      data: { application: approvedDetail },
    });
    mockFetchAdminApprovedTeachers.mockResolvedValueOnce({
      ok: true,
      data: { teachers: [sampleTeacher] },
    });
    mockFetchTeachingCatalog.mockResolvedValueOnce({
      ok: true,
      data: sampleCatalog,
    });
    mockFetchAdminTeacherPermissions.mockResolvedValueOnce({
      ok: true,
      data: {
        teacher: sampleTeacher,
        permissions: [physicsPermission],
      },
    });

    render(
      <AdminShellView
        messages={messages}
        initialSection="teacherApplications"
      />,
    );

    expect(
      await screen.findByRole('tab', {
        name: messages.adminShell.tabs.teachingPermissions,
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('tab', {
        name: new RegExp(messages.adminTeacherApplications.tabs.APPROVED),
      }),
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: new RegExp(messages.adminTeacherApplications.queue.openDetailCta),
      }),
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: messages.adminTeacherApplications.detail.managePermissionsCta,
      }),
    );

    expect(
      await screen.findByRole('heading', {
        name: new RegExp(messages.adminTeachingPermissions.sectionTitle),
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', {
        name: new RegExp(
          messages.adminTeachingPermissions.detail.activePermissionsHeading,
        ),
      }),
    ).toBeInTheDocument();
    expect(mockFetchAdminTeacherPermissions).toHaveBeenCalledWith(TEACHER_ID, {
      baseUrl: undefined,
    });
  });
});
