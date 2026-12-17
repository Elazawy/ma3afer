import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type { StudentHomeFetchResult } from '@/lib/api/onboarding';
import { StudentHomeView } from './StudentHomeView';

const mockReplace = vi.fn();
const mockFetchStudentHome = vi.fn<() => Promise<StudentHomeFetchResult>>();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/onboarding', () => ({
  fetchStudentHome: () => mockFetchStudentHome(),
}));

describe('StudentHomeView', () => {
  const messages = getMessages('ar');

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    mockReplace.mockReset();
    mockFetchStudentHome.mockReset();
    mockFetchCurrentSession.mockReset();
  });

  it('redirects incomplete Students to /onboarding', async () => {
    mockFetchStudentHome.mockResolvedValueOnce({
      state: 'onboarding_required',
    });

    render(<StudentHomeView messages={messages} />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/onboarding');
    });
  });

  it('redirects Teachers away from Student home to /teacher/apply', async () => {
    mockFetchStudentHome.mockResolvedValueOnce({ state: 'forbidden' });
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'teacher@mo3afer.com',
        displayName: 'معلم',
        avatarUrl: null,
        role: 'TEACHER',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
    });

    render(<StudentHomeView messages={messages} />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/teacher/apply');
    });
  });

  it('renders Student profile, unverified phone badge, Baccalaureate track, and devices link', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ balancePiasters: 0, activity: [] }),
    );
    mockFetchStudentHome.mockResolvedValueOnce({
      state: 'ok',
      data: {
        user: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          email: 'student@mo3afer.com',
          displayName: 'يوسف خالد',
          avatarUrl: null,
          role: 'STUDENT',
          onboardingCompleted: true,
          teacherApplicationStatus: null,
        },
        profile: {
          id: '550e8400-e29b-41d4-a716-446655440001',
          fullNameAr: 'يوسف خالد',
          phone: '+201012345678',
          phoneVerified: false,
          parentPhone: '+201198765432',
          governorate: 'GIZA',
          governorateNameAr: 'الجيزة',
          grade: {
            id: '10000000-0000-4000-8000-000000000003',
            slug: 'secondary-3',
            nameAr: 'الصف الثالث الثانوي',
            sortOrder: 3,
          },
          track: {
            id: '20000000-0000-4000-8000-000000000007',
            slug: 'baccalaureate-medicine-life-sciences',
            nameAr: 'مسار الطب وعلوم الحياة',
            system: 'BACCALAUREATE',
            sortOrder: 4,
          },
          createdAt: '2026-12-11T10:00:00.000Z',
          updatedAt: '2026-12-11T10:00:00.000Z',
        },
        registeredDevicesCount: 1,
        maxRegisteredDevices: 2,
      },
    });

    render(<StudentHomeView messages={messages} />);

    expect(
      await screen.findByText('مسار الطب وعلوم الحياة'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.studentHome.phoneUnverifiedBadge),
    ).toBeInTheDocument();
    expect(screen.getByText('+201012345678')).toHaveAttribute('dir', 'ltr');
    expect(
      await screen.findByText(messages.studentHome.wallet.empty),
    ).toBeVisible();
    expect(
      screen.getByRole('link', {
        name: messages.studentHome.manageDevicesCta,
      }),
    ).toHaveAttribute('href', '/settings/devices');
  });
});
