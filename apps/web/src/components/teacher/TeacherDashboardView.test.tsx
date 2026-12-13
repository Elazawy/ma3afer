import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeacherDashboardResponse } from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type { TeacherDashboardFetchResult } from '@/lib/api/teacher-dashboard';
import { TeacherDashboardView } from './TeacherDashboardView';

const mockReplace = vi.fn();
const mockFetchTeacherDashboard =
  vi.fn<() => Promise<TeacherDashboardFetchResult>>();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();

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

    render(<TeacherDashboardView messages={messages} />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/teacher/apply');
    });
  });

  it('redirects Students/Admins to their home route and retries cleanly on transient errors', async () => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({ state: 'forbidden' });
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
    render(<TeacherDashboardView messages={messages} />);
    expect(
      await screen.findByText(messages.teacherDashboard.emptyPermissions),
    ).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
  });
});
