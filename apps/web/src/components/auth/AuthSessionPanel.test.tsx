import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import type { AuthRequestOptions, CurrentSessionResult } from '@/lib/api/auth';
import type { LogoutResponse } from '@ma3afer/shared';
import { AuthSessionPanel } from './AuthSessionPanel';

const mockFetchCurrentSession =
  vi.fn<(options?: AuthRequestOptions) => Promise<CurrentSessionResult>>();
const mockSignOutSession =
  vi.fn<(options?: AuthRequestOptions) => Promise<LogoutResponse>>();

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: (options?: AuthRequestOptions) =>
    mockFetchCurrentSession(options),
  signOutSession: (options?: AuthRequestOptions) => mockSignOutSession(options),
  getGoogleSignInUrl: (options?: { baseUrl?: string; returnTo?: string }) => {
    const base = (options?.baseUrl ?? 'http://localhost:3000').replace(
      /\/+$/,
      '',
    );
    return options?.returnTo
      ? `${base}/auth/google?returnTo=${encodeURIComponent(options.returnTo)}`
      : `${base}/auth/google`;
  },
}));

describe('AuthSessionPanel', () => {
  const messages = getMessages('ar');

  beforeEach(() => {
    mockFetchCurrentSession.mockReset();
    mockSignOutSession.mockReset();
    window.history.replaceState({}, '', '/');
  });

  it('renders Arabic Google sign-in CTA when unauthenticated and respects apiBaseUrl', async () => {
    mockFetchCurrentSession.mockResolvedValueOnce({ state: 'unauthenticated' });

    render(
      <AuthSessionPanel
        copy={messages.auth}
        apiBaseUrl="https://api.mo3afer.com"
      />,
    );

    const signInLink = await screen.findByRole('link', {
      name: messages.auth.signInWithGoogleCta,
    });
    expect(signInLink).toHaveAttribute(
      'href',
      'https://api.mo3afer.com/auth/google?returnTo=%2F',
    );
    expect(mockFetchCurrentSession).toHaveBeenCalledWith({
      baseUrl: 'https://api.mo3afer.com',
    });
    expect(
      screen.getByText(messages.auth.unauthenticatedHeadline),
    ).toBeInTheDocument();
  });

  it('displays authenticated user identity with isolated LTR email, role, onboarding state, and handles sign-out', async () => {
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'student@example.com',
        displayName: 'يوسف خالد',
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: false,
        teacherApplicationStatus: null,
      },
    });
    mockSignOutSession.mockResolvedValueOnce({ ok: true });

    render(
      <AuthSessionPanel
        copy={messages.auth}
        apiBaseUrl="https://api.mo3afer.com"
      />,
    );

    expect(await screen.findByText('يوسف خالد')).toBeInTheDocument();
    const emailNode = screen.getByText('student@example.com');
    expect(emailNode).toHaveAttribute('dir', 'ltr');
    expect(screen.getByText(messages.auth.roles.STUDENT)).toBeInTheDocument();
    expect(
      screen.getByText(messages.auth.onboardingStates.pending),
    ).toBeInTheDocument();

    const signOutButton = screen.getByRole('button', {
      name: messages.auth.signOutCta,
    });
    fireEvent.click(signOutButton);

    await waitFor(() => {
      expect(mockSignOutSession).toHaveBeenCalledWith({
        baseUrl: 'https://api.mo3afer.com',
      });
    });

    expect(
      await screen.findByRole('link', {
        name: messages.auth.signInWithGoogleCta,
      }),
    ).toBeInTheDocument();
  });

  it('shows cancelled Google OAuth alert when authError=google_cancelled', async () => {
    mockFetchCurrentSession.mockResolvedValueOnce({ state: 'unauthenticated' });

    render(
      <AuthSessionPanel
        copy={messages.auth}
        initialAuthError="google_cancelled"
      />,
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(messages.auth.errors.googleCancelled);
  });

  it('shows error alert with retry CTA on network failure and recovers on retry', async () => {
    mockFetchCurrentSession
      .mockResolvedValueOnce({ state: 'error', reason: 'network_error' })
      .mockResolvedValueOnce({
        state: 'authenticated',
        user: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          email: 'admin@mo3afer.com',
          displayName: 'مسؤول المنصة',
          avatarUrl: null,
          role: 'ADMIN',
          onboardingCompleted: true,
          teacherApplicationStatus: null,
        },
      });

    render(<AuthSessionPanel copy={messages.auth} />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(messages.auth.errors.networkError);

    const retryButton = screen.getByRole('button', {
      name: messages.auth.retryCta,
    });
    fireEvent.click(retryButton);

    expect(await screen.findByText('مسؤول المنصة')).toBeInTheDocument();
    expect(screen.getByText(messages.auth.roles.ADMIN)).toBeInTheDocument();
    expect(
      screen.getByText(messages.auth.onboardingStates.completed),
    ).toBeInTheDocument();
  });

  it('links approved Teachers to /teacher and pending/rejected Teachers to /teacher/apply', async () => {
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440010',
        email: 'approved.teacher@mo3afer.com',
        displayName: 'أستاذ معتمد',
        avatarUrl: null,
        role: 'TEACHER',
        onboardingCompleted: true,
        teacherApplicationStatus: 'APPROVED',
      },
    });

    const { unmount } = render(<AuthSessionPanel copy={messages.auth} />);
    const dashboardLink = await screen.findByRole('link', {
      name: messages.auth.routes.goToTeacherDashboardCta,
    });
    expect(dashboardLink).toHaveAttribute('href', '/teacher');

    unmount();

    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440011',
        email: 'pending.teacher@mo3afer.com',
        displayName: 'أستاذ قيد المراجعة',
        avatarUrl: null,
        role: 'TEACHER',
        onboardingCompleted: true,
        teacherApplicationStatus: 'SUBMITTED',
      },
    });

    render(<AuthSessionPanel copy={messages.auth} />);
    const applyLink = await screen.findByRole('link', {
      name: messages.auth.routes.goToTeacherApplyCta,
    });
    expect(applyLink).toHaveAttribute('href', '/teacher/apply');
  });
});
