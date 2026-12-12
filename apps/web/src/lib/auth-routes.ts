import type { CurrentUser } from '@ma3afer/shared';

/**
 * Resolves the canonical home route for an authenticated user based on role and onboarding state.
 */
export function resolveAuthenticatedHomeRoute(user: CurrentUser): string {
  if (user.role === 'ADMIN') {
    return '/admin';
  }
  if (!user.onboardingCompleted) {
    return '/onboarding';
  }
  if (user.role === 'TEACHER') {
    return user.teacherApplicationStatus === 'APPROVED'
      ? '/teacher'
      : '/teacher/apply';
  }
  return '/student';
}
