import { describe, expect, it } from 'vitest';
import {
  authProviderSchema,
  currentUserSchema,
  isSafeRelativePath,
  logoutResponseSchema,
  sanitizeReturnTo,
  userRoleSchema,
} from './auth.js';

describe('Auth contract schemas', () => {
  it('accepts valid MVP user roles and rejects unknown roles', () => {
    expect(userRoleSchema.parse('STUDENT')).toBe('STUDENT');
    expect(userRoleSchema.parse('TEACHER')).toBe('TEACHER');
    expect(userRoleSchema.parse('ADMIN')).toBe('ADMIN');
    expect(userRoleSchema.safeParse('SUPERADMIN').success).toBe(false);
  });

  it('accepts GOOGLE auth provider and rejects unsupported providers', () => {
    expect(authProviderSchema.parse('GOOGLE')).toBe('GOOGLE');
    expect(authProviderSchema.safeParse('FACEBOOK').success).toBe(false);
  });

  it('validates a complete currentUser payload and rejects invalid fields', () => {
    const validUser = currentUserSchema.parse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'student@example.com',
      displayName: 'أحمد علي',
      avatarUrl: 'https://lh3.googleusercontent.com/a/example',
      role: 'STUDENT',
      onboardingCompleted: false,
      teacherApplicationStatus: null,
    });

    expect(validUser).toEqual({
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'student@example.com',
      displayName: 'أحمد علي',
      avatarUrl: 'https://lh3.googleusercontent.com/a/example',
      role: 'STUDENT',
      onboardingCompleted: false,
      teacherApplicationStatus: null,
    });

    const nullableUser = currentUserSchema.parse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: null,
      displayName: null,
      avatarUrl: null,
      role: 'ADMIN',
      onboardingCompleted: true,
      teacherApplicationStatus: null,
    });
    expect(nullableUser.role).toBe('ADMIN');

    const teacherUser = currentUserSchema.parse({
      id: '550e8400-e29b-41d4-a716-446655440001',
      email: 'teacher@example.com',
      displayName: 'أستاذ طارق',
      avatarUrl: null,
      role: 'TEACHER',
      onboardingCompleted: true,
      teacherApplicationStatus: 'APPROVED',
    });
    expect(teacherUser.teacherApplicationStatus).toBe('APPROVED');

    expect(
      currentUserSchema.safeParse({
        id: 'not-a-uuid',
        email: 'student@example.com',
        displayName: null,
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: false,
        teacherApplicationStatus: null,
      }).success,
    ).toBe(false);

    expect(
      currentUserSchema.safeParse({
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'not-an-email',
        displayName: null,
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: false,
        teacherApplicationStatus: null,
      }).success,
    ).toBe(false);

    expect(
      currentUserSchema.safeParse({
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'student@example.com',
        displayName: null,
        avatarUrl: null,
        role: 'GUEST',
        onboardingCompleted: false,
        teacherApplicationStatus: null,
      }).success,
    ).toBe(false);

    expect(
      currentUserSchema.safeParse({
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'teacher@example.com',
        displayName: null,
        avatarUrl: null,
        role: 'TEACHER',
        onboardingCompleted: true,
        teacherApplicationStatus: 'UNKNOWN',
      }).success,
    ).toBe(false);
  });

  it('validates logoutResponse payloads', () => {
    expect(logoutResponseSchema.parse({ ok: true })).toEqual({ ok: true });
    expect(logoutResponseSchema.safeParse({ ok: 'yes' }).success).toBe(false);
  });

  it('sanitizes returnTo paths and rejects open-redirect or control-character inputs', () => {
    expect(isSafeRelativePath('/')).toBe(true);
    expect(isSafeRelativePath('/courses/1?tab=2')).toBe(true);
    expect(sanitizeReturnTo('/onboarding')).toBe('/onboarding');

    expect(isSafeRelativePath(undefined)).toBe(false);
    expect(isSafeRelativePath('//evil.com')).toBe(false);
    expect(isSafeRelativePath('https://evil.com')).toBe(false);
    expect(isSafeRelativePath('/\\evil.com')).toBe(false);
    expect(isSafeRelativePath('/ok\r\nSet-Cookie: a=b')).toBe(false);
    expect(sanitizeReturnTo('https://evil.com')).toBe('/');
    expect(sanitizeReturnTo('/ok\u0000evil')).toBe('/');
  });
});
