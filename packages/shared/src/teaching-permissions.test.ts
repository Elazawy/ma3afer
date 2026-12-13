import { describe, expect, it } from 'vitest';
import {
  TEACHING_PERMISSION_ERROR_CODES,
  adminApprovedTeacherListResponseSchema,
  adminTeacherPermissionsResponseSchema,
  grantTeachingPermissionInputSchema,
  grantTeachingPermissionResponseSchema,
  revokeTeachingPermissionResponseSchema,
} from './teaching-permissions.js';

const TEACHER_ID = '550e8400-e29b-41d4-a716-446655440010';
const SUBJECT_ID = '30000000-0000-4000-8000-000000000001';
const GRADE_ID = '10000000-0000-4000-8000-000000000003';
const PERMISSION_ID = '60000000-0000-4000-8000-000000000001';

const samplePermission = {
  id: PERMISSION_ID,
  subjectId: SUBJECT_ID,
  gradeId: GRADE_ID,
  subject: {
    id: SUBJECT_ID,
    slug: 'physics',
    nameAr: 'الفيزياء',
    sortOrder: 1,
  },
  grade: {
    id: GRADE_ID,
    slug: 'secondary-3',
    nameAr: 'الصف الثالث الثانوي',
    sortOrder: 3,
  },
  grantedAt: '2026-12-12T12:00:00.000Z',
};

const sampleTeacherSummary = {
  id: TEACHER_ID,
  email: 'teacher@mo3afer.com',
  displayName: 'أستاذ حسن',
  avatarUrl: null,
  phone: '+201055556666',
  approvedAt: '2026-12-12T12:00:00.000Z',
  permissionsCount: 1,
};

describe('Teaching Permissions contracts & validation', () => {
  it('defines canonical Teaching Permission error codes', () => {
    expect(TEACHING_PERMISSION_ERROR_CODES).toEqual({
      TEACHER_NOT_FOUND: 'TEACHER_NOT_FOUND',
      TEACHER_NOT_APPROVED: 'TEACHER_NOT_APPROVED',
      TEACHING_PERMISSION_ALREADY_EXISTS: 'TEACHING_PERMISSION_ALREADY_EXISTS',
      TEACHING_PERMISSION_NOT_FOUND: 'TEACHING_PERMISSION_NOT_FOUND',
      INVALID_CATALOG_SELECTION: 'INVALID_CATALOG_SELECTION',
    });
  });

  it('validates grantTeachingPermissionInputSchema, strips unknown keys, and emits Arabic error messages', () => {
    const parsed = grantTeachingPermissionInputSchema.parse({
      subjectId: SUBJECT_ID,
      gradeId: GRADE_ID,
      teacherId: TEACHER_ID,
      grantedById: TEACHER_ID,
    });
    expect(parsed).toEqual({
      subjectId: SUBJECT_ID,
      gradeId: GRADE_ID,
    });

    const invalidUuid = grantTeachingPermissionInputSchema.safeParse({
      subjectId: 'not-a-uuid',
      gradeId: GRADE_ID,
    });
    expect(invalidUuid.success).toBe(false);
    if (!invalidUuid.success) {
      expect(invalidUuid.error.issues[0]?.message).toBe('المعرّف غير صالح.');
    }

    const missingGrade = grantTeachingPermissionInputSchema.safeParse({
      subjectId: SUBJECT_ID,
    });
    expect(missingGrade.success).toBe(false);
    if (!missingGrade.success) {
      expect(missingGrade.error.issues[0]?.message).toBe('المعرّف غير صالح.');
    }
  });

  it('parses valid Admin Teaching Permission response payloads and rejects invalid shapes', () => {
    expect(
      adminApprovedTeacherListResponseSchema.parse({
        teachers: [sampleTeacherSummary],
      }),
    ).toEqual({ teachers: [sampleTeacherSummary] });

    expect(
      adminTeacherPermissionsResponseSchema.parse({
        teacher: sampleTeacherSummary,
        permissions: [samplePermission],
      }),
    ).toEqual({
      teacher: sampleTeacherSummary,
      permissions: [samplePermission],
    });

    expect(
      grantTeachingPermissionResponseSchema.parse({
        permission: samplePermission,
        permissions: [samplePermission],
      }),
    ).toEqual({
      permission: samplePermission,
      permissions: [samplePermission],
    });

    expect(
      revokeTeachingPermissionResponseSchema.parse({
        revokedPermissionId: PERMISSION_ID,
        permissions: [],
      }),
    ).toEqual({
      revokedPermissionId: PERMISSION_ID,
      permissions: [],
    });

    expect(
      adminApprovedTeacherListResponseSchema.safeParse({
        teachers: [{ ...sampleTeacherSummary, permissionsCount: -1 }],
      }).success,
    ).toBe(false);

    expect(
      revokeTeachingPermissionResponseSchema.safeParse({
        revokedPermissionId: 'invalid-uuid',
        permissions: [],
      }).success,
    ).toBe(false);
  });
});
