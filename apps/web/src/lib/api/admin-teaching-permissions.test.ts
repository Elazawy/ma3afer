import type {
  AdminApprovedTeacherListResponse,
  AdminApprovedTeacherSummary,
  AdminTeacherPermissionsResponse,
  GrantTeachingPermissionInput,
  GrantTeachingPermissionResponse,
  RevokeTeachingPermissionResponse,
} from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  fetchAdminApprovedTeachers,
  fetchAdminTeacherPermissions,
  grantAdminTeacherPermission,
  revokeAdminTeacherPermission,
  type OpenApiAdminApprovedTeacherListResponseDto,
  type OpenApiAdminApprovedTeacherSummaryDto,
  type OpenApiAdminTeacherPermissionsResponseDto,
  type OpenApiGrantTeachingPermissionDto,
  type OpenApiGrantTeachingPermissionResponseDto,
  type OpenApiRevokeTeachingPermissionResponseDto,
} from './admin-teaching-permissions';

const TEACHER_ID = '550e8400-e29b-41d4-a716-446655440010';
const SUBJECT_ID = '30000000-0000-4000-8000-000000000001';
const GRADE_ID = '10000000-0000-4000-8000-000000000003';
const PERMISSION_ID = '60000000-0000-4000-8000-000000000001';

const sampleTeacher: AdminApprovedTeacherSummary = {
  id: TEACHER_ID,
  email: 'teacher@mo3afer.com',
  displayName: 'أستاذ حسن',
  avatarUrl: null,
  phone: '+201055556666',
  approvedAt: '2026-12-12T12:00:00.000Z',
  permissionsCount: 1,
};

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

describe('OpenAPI admin teaching permissions contract alignment', () => {
  it('keeps generated teaching permission DTOs aligned with @ma3afer/shared', () => {
    expectTypeOf<OpenApiAdminApprovedTeacherSummaryDto>().toEqualTypeOf<AdminApprovedTeacherSummary>();
    expectTypeOf<OpenApiAdminApprovedTeacherListResponseDto>().toEqualTypeOf<AdminApprovedTeacherListResponse>();
    expectTypeOf<OpenApiAdminTeacherPermissionsResponseDto>().toEqualTypeOf<AdminTeacherPermissionsResponse>();
    expectTypeOf<OpenApiGrantTeachingPermissionDto>().toEqualTypeOf<GrantTeachingPermissionInput>();
    expectTypeOf<OpenApiGrantTeachingPermissionResponseDto>().toEqualTypeOf<GrantTeachingPermissionResponse>();
    expectTypeOf<OpenApiRevokeTeachingPermissionResponseDto>().toEqualTypeOf<RevokeTeachingPermissionResponse>();
  });

  it('calls list, detail, grant, and revoke endpoints with credentials and surfaces structured errors', async () => {
    const listPayload: AdminApprovedTeacherListResponse = {
      teachers: [sampleTeacher],
    };
    const listRes = await fetchAdminApprovedTeachers({
      baseUrl: 'http://localhost:3000',
      fetch: async (input, init) => {
        const req = input instanceof Request ? input : null;
        expect(req ? req.url : String(input)).toBe(
          'http://localhost:3000/admin/teachers',
        );
        expect(req?.credentials ?? init?.credentials).toBe('include');
        return new Response(JSON.stringify(listPayload), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });
    expect(listRes).toEqual({ ok: true, data: listPayload });

    const detailPayload: AdminTeacherPermissionsResponse = {
      teacher: sampleTeacher,
      permissions: [samplePermission],
    };
    const detailRes = await fetchAdminTeacherPermissions(TEACHER_ID, {
      baseUrl: 'http://localhost:3000',
      fetch: async (input, init) => {
        const req = input instanceof Request ? input : null;
        expect(req ? req.url : String(input)).toBe(
          `http://localhost:3000/admin/teachers/${TEACHER_ID}/permissions`,
        );
        expect(req?.credentials ?? init?.credentials).toBe('include');
        return new Response(JSON.stringify(detailPayload), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });
    expect(detailRes).toEqual({ ok: true, data: detailPayload });

    const grantPayload: GrantTeachingPermissionResponse = {
      permission: samplePermission,
      permissions: [samplePermission],
    };
    const grantOk = await grantAdminTeacherPermission(
      TEACHER_ID,
      { subjectId: SUBJECT_ID, gradeId: GRADE_ID },
      {
        baseUrl: 'http://localhost:3000',
        fetch: async (input, init) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            `http://localhost:3000/admin/teachers/${TEACHER_ID}/permissions`,
          );
          expect(req?.method ?? init?.method).toBe('POST');
          expect(req?.credentials ?? init?.credentials).toBe('include');
          return new Response(JSON.stringify(grantPayload), {
            status: 201,
            headers: { 'content-type': 'application/json' },
          });
        },
      },
    );
    expect(grantOk).toEqual({ ok: true, data: grantPayload });

    const grantDuplicate = await grantAdminTeacherPermission(
      TEACHER_ID,
      { subjectId: SUBJECT_ID, gradeId: GRADE_ID },
      {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(
            JSON.stringify({
              statusCode: 409,
              code: 'TEACHING_PERMISSION_ALREADY_EXISTS',
              message: 'يمتلك المعلم هذه الصلاحية لهذه المادة والصف بالفعل.',
            }),
            { status: 409, headers: { 'content-type': 'application/json' } },
          ),
      },
    );
    expect(grantDuplicate).toMatchObject({
      ok: false,
      status: 409,
      code: 'TEACHING_PERMISSION_ALREADY_EXISTS',
    });

    const revokePayload: RevokeTeachingPermissionResponse = {
      revokedPermissionId: PERMISSION_ID,
      permissions: [],
    };
    const revokeOk = await revokeAdminTeacherPermission(
      TEACHER_ID,
      PERMISSION_ID,
      {
        baseUrl: 'http://localhost:3000',
        fetch: async (input, init) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            `http://localhost:3000/admin/teachers/${TEACHER_ID}/permissions/${PERMISSION_ID}`,
          );
          expect(req?.method ?? init?.method).toBe('DELETE');
          expect(req?.credentials ?? init?.credentials).toBe('include');
          return new Response(JSON.stringify(revokePayload), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      },
    );
    expect(revokeOk).toEqual({ ok: true, data: revokePayload });

    const revokeMissing = await revokeAdminTeacherPermission(
      TEACHER_ID,
      PERMISSION_ID,
      {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(
            JSON.stringify({
              statusCode: 404,
              code: 'TEACHING_PERMISSION_NOT_FOUND',
              message: 'صلاحية التدريس المطلوبة غير موجودة لهذا المعلم.',
            }),
            { status: 404, headers: { 'content-type': 'application/json' } },
          ),
      },
    );
    expect(revokeMissing).toMatchObject({
      ok: false,
      status: 404,
      code: 'TEACHING_PERMISSION_NOT_FOUND',
    });
  });
});
