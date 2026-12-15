import { z } from 'zod';
import { teacherApplicationStatusSchema } from './teacher-application.js';

export const USER_ROLES = ['STUDENT', 'TEACHER', 'ADMIN'] as const;
export const userRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof userRoleSchema>;

export const authProviderSchema = z.enum(['GOOGLE']);
export type AuthProvider = z.infer<typeof authProviderSchema>;

export const currentUserSchema = z.object({
  id: z.uuid(),
  email: z.email().nullable(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  role: userRoleSchema,
  onboardingCompleted: z.boolean(),
  teacherApplicationStatus: teacherApplicationStatusSchema.nullable(),
});
export type CurrentUser = z.infer<typeof currentUserSchema>;

export const logoutResponseSchema = z.object({
  ok: z.boolean(),
});
export type LogoutResponse = z.infer<typeof logoutResponseSchema>;

export const AUTH_ERROR_QUERY_PARAM = 'authError';

export const AUTH_ERROR_CODES = {
  GOOGLE_CANCELLED: 'google_cancelled',
} as const;

export type AuthErrorCode =
  (typeof AUTH_ERROR_CODES)[keyof typeof AUTH_ERROR_CODES];

function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Returns whether `raw` is a safe same-origin relative path (excluding protocol-relative,
 * backslash, or control-character strings).
 */
export function isSafeRelativePath(raw: string | undefined): raw is string {
  return (
    typeof raw === 'string' &&
    raw.startsWith('/') &&
    !raw.startsWith('//') &&
    !raw.includes('\\') &&
    !hasControlCharacter(raw)
  );
}

/**
 * Normalizes a post-auth `returnTo` query parameter to a safe relative path, defaulting to `'/'`.
 */
export function sanitizeReturnTo(raw: string | undefined): string {
  return isSafeRelativePath(raw) ? raw : '/';
}
