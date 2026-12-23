import type { StudentHomeResponse } from '@ma3afer/shared';

export function studentHome(phoneVerified = false): StudentHomeResponse {
  return {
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
      phoneVerified,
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
  };
}
