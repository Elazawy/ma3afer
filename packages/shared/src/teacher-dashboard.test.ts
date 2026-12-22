import { describe, expect, it } from 'vitest';
import {
  teacherDashboardApplicationSummarySchema,
  teacherDashboardResponseSchema,
} from './teacher-dashboard.js';

describe('Teacher Dashboard contract schemas', () => {
  it('validates an approved Teacher Dashboard response and rejects non-APPROVED statuses', () => {
    const validSummary = teacherDashboardApplicationSummarySchema.parse({
      id: '550e8400-e29b-41d4-a716-446655440010',
      status: 'APPROVED',
      phone: '+201012345678',
      phoneVerified: true,
      phoneVerifiedAt: '2026-12-12T14:00:00.000Z',
      yearsOfExperience: 7,
      approvedAt: '2026-12-12T14:00:00.000Z',
    });
    expect(validSummary.status).toBe('APPROVED');

    expect(
      teacherDashboardApplicationSummarySchema.safeParse({
        ...validSummary,
        status: 'SUBMITTED',
      }).success,
    ).toBe(false);

    const payload = teacherDashboardResponseSchema.parse({
      user: {
        id: '550e8400-e29b-41d4-a716-446655440020',
        email: 'teacher@mo3afer.com',
        displayName: 'أستاذ طارق',
        avatarUrl: null,
        role: 'TEACHER',
        onboardingCompleted: true,
        teacherApplicationStatus: 'APPROVED',
      },
      application: validSummary,
      profile: { bio: null, introVideoUrl: null },
      earnings: {
        pendingPiasters: 0,
        availablePiasters: 0,
        withdrawnPiasters: 0,
        minimumPayoutPiasters: null,
        requestedPiasters: 0,
        spendablePiasters: 0,
        payoutRequests: [],
        batchDeductionsPiasters: 0,
        sales: [],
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
          grantedAt: '2026-12-12T14:00:00.000Z',
        },
      ],
    });

    expect(payload.permissions).toHaveLength(1);
    expect(payload.user.teacherApplicationStatus).toBe('APPROVED');
  });
});
