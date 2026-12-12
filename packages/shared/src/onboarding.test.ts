import { describe, expect, it } from 'vitest';
import {
  ONBOARDING_ERROR_CODES,
  arabicFullNameSchema,
  studentHomeResponseSchema,
  studentOnboardingInputSchema,
  teacherOnboardingResponseSchema,
} from './onboarding.js';
import { EGYPTIAN_PHONE_ERROR_AR } from './phone.js';

describe('Onboarding contracts & Arabic validation', () => {
  it('validates and normalizes Arabic full names with at least two words', () => {
    expect(arabicFullNameSchema.parse('  أحمد   محمد   علي  ')).toBe(
      'أحمد محمد علي',
    );
    expect(arabicFullNameSchema.parse('مُحَمَّد عَبْدُ ٱللَّه')).toBe('مُحَمَّد عَبْدُ ٱللَّه');

    expect(arabicFullNameSchema.safeParse('أحمد').success).toBe(false);
    expect(arabicFullNameSchema.safeParse('Ahmed Ali').success).toBe(false);
    expect(arabicFullNameSchema.safeParse('أحمد 123').success).toBe(false);
  });

  it('normalizes valid student onboarding input and rejects invalid Egyptian phones with Arabic messages', () => {
    const valid = studentOnboardingInputSchema.parse({
      fullNameAr: '  يوسف   خالد  ',
      phone: '٠١٠-١٢٣٤-٥٦٧٨',
      parentPhone: '01198765432',
      gradeId: '10000000-0000-4000-8000-000000000002',
      trackId: '20000000-0000-4000-8000-000000000007',
      governorate: 'GIZA',
    });

    expect(valid).toEqual({
      fullNameAr: 'يوسف خالد',
      phone: '+201012345678',
      parentPhone: '+201198765432',
      gradeId: '10000000-0000-4000-8000-000000000002',
      trackId: '20000000-0000-4000-8000-000000000007',
      governorate: 'GIZA',
    });

    const invalid = studentOnboardingInputSchema.safeParse({
      fullNameAr: 'يوسف خالد',
      phone: '01312345678',
      parentPhone: '0223456789',
      gradeId: '10000000-0000-4000-8000-000000000002',
      trackId: '20000000-0000-4000-8000-000000000007',
      governorate: 'GIZA',
    });

    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const messages = invalid.error.issues.map((issue) => issue.message);
      expect(messages).toContain(EGYPTIAN_PHONE_ERROR_AR);
    }
  });

  it('validates student home and teacher onboarding response schemas', () => {
    expect(ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED).toBe(
      'ONBOARDING_REQUIRED',
    );

    const studentHome = studentHomeResponseSchema.parse({
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'student@example.com',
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
        governorate: 'CAIRO',
        governorateNameAr: 'القاهرة',
        grade: {
          id: '10000000-0000-4000-8000-000000000003',
          slug: 'secondary-3',
          nameAr: 'الصف الثالث الثانوي',
          sortOrder: 3,
        },
        track: {
          id: '20000000-0000-4000-8000-000000000008',
          slug: 'baccalaureate-engineering-cs',
          nameAr: 'مسار الهندسة وعلوم الحاسب',
          system: 'BACCALAUREATE',
          sortOrder: 5,
        },
        createdAt: '2026-12-11T10:00:00.000Z',
        updatedAt: '2026-12-11T10:00:00.000Z',
      },
      registeredDevicesCount: 1,
      maxRegisteredDevices: 2,
    });

    expect(studentHome.profile.phoneVerified).toBe(false);

    const teacherRes = teacherOnboardingResponseSchema.parse({
      user: {
        id: '550e8400-e29b-41d4-a716-446655440002',
        email: 'teacher@example.com',
        displayName: 'أستاذ محمود',
        avatarUrl: null,
        role: 'TEACHER',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
      nextRoute: '/teacher/apply',
    });

    expect(teacherRes.nextRoute).toBe('/teacher/apply');
  });
});
