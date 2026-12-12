import type {
  AdminTeacherApplicationDetailResponse,
  AdminTeacherApplicationListResponse,
  ApproveTeacherApplicationInput,
  RejectTeacherApplicationInput,
  TeachingPermissionItem,
} from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  approveAdminTeacherApplication,
  fetchAdminTeacherApplicationDetail,
  fetchAdminTeacherApplications,
  getAdminNationalIdDownloadUrl,
  rejectAdminTeacherApplication,
  type OpenApiAdminTeacherApplicationDetailResponseDto,
  type OpenApiAdminTeacherApplicationListResponseDto,
  type OpenApiApproveTeacherApplicationDto,
  type OpenApiRejectTeacherApplicationDto,
  type OpenApiTeachingPermissionItemDto,
} from './admin-teacher-applications';

describe('OpenAPI admin teacher application review contract alignment', () => {
  it('keeps generated admin review DTOs aligned with @ma3afer/shared', () => {
    expectTypeOf<OpenApiAdminTeacherApplicationListResponseDto>().toEqualTypeOf<AdminTeacherApplicationListResponse>();
    expectTypeOf<OpenApiAdminTeacherApplicationDetailResponseDto>().toEqualTypeOf<AdminTeacherApplicationDetailResponse>();
    expectTypeOf<OpenApiApproveTeacherApplicationDto>().toEqualTypeOf<ApproveTeacherApplicationInput>();
    expectTypeOf<OpenApiRejectTeacherApplicationDto>().toEqualTypeOf<RejectTeacherApplicationInput>();
    expectTypeOf<OpenApiTeachingPermissionItemDto>().toEqualTypeOf<TeachingPermissionItem>();
  });

  it('builds Admin National ID download URL and calls review endpoints with credentials', async () => {
    expect(
      getAdminNationalIdDownloadUrl('app-1', 'https://api.mo3afer.com/'),
    ).toBe(
      'https://api.mo3afer.com/admin/teacher-applications/app-1/national-id',
    );

    const sampleList: AdminTeacherApplicationListResponse = {
      applications: [],
      counts: { submitted: 0, approved: 0, rejected: 0 },
    };

    const listRes = await fetchAdminTeacherApplications(
      { status: 'SUBMITTED' },
      {
        baseUrl: 'http://localhost:3000',
        fetch: async (input, init) => {
          const req = input instanceof Request ? input : null;
          const url = req ? req.url : String(input);
          expect(url).toBe(
            'http://localhost:3000/admin/teacher-applications?status=SUBMITTED',
          );
          expect(req?.credentials ?? init?.credentials).toBe('include');
          return new Response(JSON.stringify(sampleList), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      },
    );
    expect(listRes).toEqual({ ok: true, data: sampleList });

    const detailId = '550e8400-e29b-41d4-a716-446655440010';
    const failApprove = await approveAdminTeacherApplication(
      detailId,
      {
        phoneVerified: true,
        permissions: [
          {
            subjectId: '30000000-0000-4000-8000-000000000001',
            gradeId: '10000000-0000-4000-8000-000000000003',
          },
        ],
      },
      {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(
            JSON.stringify({
              statusCode: 409,
              code: 'APPLICATION_NOT_SUBMITTED',
              message: 'يمكن مراجعة الطلبات المرسلة للمراجعة فقط.',
            }),
            { status: 409, headers: { 'content-type': 'application/json' } },
          ),
      },
    );
    expect(failApprove).toMatchObject({
      ok: false,
      status: 409,
      code: 'APPLICATION_NOT_SUBMITTED',
    });

    const failReject = await rejectAdminTeacherApplication(
      detailId,
      { reason: 'صورة غير واضحة' },
      {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(
            JSON.stringify({
              statusCode: 400,
              code: 'VALIDATION_ERROR',
              message: 'سبب الرفض مطلوب.',
              fieldErrors: { reason: 'سبب الرفض مطلوب.' },
            }),
            { status: 400, headers: { 'content-type': 'application/json' } },
          ),
      },
    );
    expect(failReject).toMatchObject({
      ok: false,
      status: 400,
      fieldErrors: { reason: 'سبب الرفض مطلوب.' },
    });

    const missingDetail = await fetchAdminTeacherApplicationDetail(detailId, {
      baseUrl: 'http://localhost:3000',
      fetch: async () =>
        new Response(
          JSON.stringify({
            statusCode: 404,
            code: 'APPLICATION_NOT_FOUND',
            message: 'غير موجود',
          }),
          { status: 404, headers: { 'content-type': 'application/json' } },
        ),
    });
    expect(missingDetail).toMatchObject({
      ok: false,
      status: 404,
      code: 'APPLICATION_NOT_FOUND',
    });
  });
});
