import type { TeacherDashboardResponse } from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { emptyTeacherEarnings } from '@/lib/api/teacher-dashboard.fixtures';
import {
  fetchTeacherDashboard,
  type OpenApiTeacherDashboardResponseDto,
} from './teacher-dashboard';

describe('OpenAPI teacher dashboard contract alignment', () => {
  it('keeps generated TeacherDashboardResponseDto aligned with @ma3afer/shared', () => {
    expectTypeOf<OpenApiTeacherDashboardResponseDto>().toEqualTypeOf<TeacherDashboardResponse>();
  });

  it('maps GET /teacher/dashboard responses across 200, 401, onboarding_required, approval_required, forbidden, and errors', async () => {
    const sampleDashboard: TeacherDashboardResponse = {
      user: {
        id: '550e8400-e29b-41d4-a716-446655440020',
        email: 'teacher@mo3afer.com',
        displayName: 'أستاذ طارق',
        avatarUrl: null,
        role: 'TEACHER',
        onboardingCompleted: true,
        teacherApplicationStatus: 'APPROVED',
      },
      application: {
        id: '550e8400-e29b-41d4-a716-446655440010',
        status: 'APPROVED',
        phone: '+201012345678',
        phoneVerified: true,
        phoneVerifiedAt: '2026-12-12T12:00:00.000Z',
        yearsOfExperience: 6,
        approvedAt: '2026-12-12T12:00:00.000Z',
      },
      profile: { bio: null, introVideoUrl: null },
      earnings: emptyTeacherEarnings,
      permissions: [],
    };

    expect(
      await fetchTeacherDashboard({
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(JSON.stringify(sampleDashboard), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      }),
    ).toEqual({ state: 'ok', data: sampleDashboard });

    expect(
      await fetchTeacherDashboard({
        baseUrl: 'http://localhost:3000',
        fetch: async () => new Response(null, { status: 401 }),
      }),
    ).toEqual({ state: 'unauthenticated' });

    expect(
      await fetchTeacherDashboard({
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(JSON.stringify({ code: 'ONBOARDING_REQUIRED' }), {
            status: 403,
            headers: { 'content-type': 'application/json' },
          }),
      }),
    ).toEqual({ state: 'onboarding_required' });

    expect(
      await fetchTeacherDashboard({
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(JSON.stringify({ code: 'TEACHER_APPROVAL_REQUIRED' }), {
            status: 403,
            headers: { 'content-type': 'application/json' },
          }),
      }),
    ).toEqual({ state: 'approval_required' });

    expect(
      await fetchTeacherDashboard({
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(JSON.stringify({ code: 'ROLE_FORBIDDEN' }), {
            status: 403,
            headers: { 'content-type': 'application/json' },
          }),
      }),
    ).toEqual({ state: 'forbidden' });

    expect(
      await fetchTeacherDashboard({
        baseUrl: 'http://localhost:3000',
        fetch: async () => {
          throw new Error('ECONNREFUSED');
        },
      }),
    ).toEqual({ state: 'error' });
  });
});
