import type {
  AcademicCatalogResponse,
  StudentHomeResponse,
  TeacherOnboardingResponse,
} from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  fetchAcademicCatalog,
  fetchStudentHome,
  submitStudentOnboarding,
  type OpenApiAcademicCatalogResponseDto,
  type OpenApiStudentHomeResponseDto,
  type OpenApiTeacherOnboardingResponseDto,
} from './onboarding';

describe('OpenAPI onboarding & catalog contract alignment', () => {
  it('keeps generated catalog and onboarding DTOs aligned with @ma3afer/shared', () => {
    expectTypeOf<OpenApiAcademicCatalogResponseDto>().toEqualTypeOf<AcademicCatalogResponse>();
    expectTypeOf<OpenApiStudentHomeResponseDto>().toEqualTypeOf<StudentHomeResponse>();
    expectTypeOf<OpenApiTeacherOnboardingResponseDto>().toEqualTypeOf<TeacherOnboardingResponse>();
  });

  it('fetches academic catalog and maps onboarding validation errors', async () => {
    const catalogPayload: AcademicCatalogResponse = {
      grades: [
        {
          id: '10000000-0000-4000-8000-000000000002',
          slug: 'secondary-2',
          nameAr: 'الصف الثاني الثانوي',
          sortOrder: 2,
          tracks: [
            {
              id: '20000000-0000-4000-8000-000000000007',
              slug: 'baccalaureate-medicine-life-sciences',
              nameAr: 'مسار الطب وعلوم الحياة',
              system: 'BACCALAUREATE',
              sortOrder: 3,
            },
          ],
        },
      ],
    };

    const catalog = await fetchAcademicCatalog({
      baseUrl: 'http://localhost:3000',
      fetch: async () =>
        new Response(JSON.stringify(catalogPayload), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    });
    expect(catalog.grades[0]?.tracks[0]?.nameAr).toBe('مسار الطب وعلوم الحياة');

    const errRes = await submitStudentOnboarding(
      {
        fullNameAr: 'أحمد علي',
        phone: '01312345678',
        parentPhone: '01012345678',
        gradeId: '10000000-0000-4000-8000-000000000002',
        trackId: '20000000-0000-4000-8000-000000000007',
        governorate: 'CAIRO',
      },
      {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(
            JSON.stringify({
              statusCode: 400,
              code: 'VALIDATION_ERROR',
              message: 'يرجى إدخال رقم هاتف مصري صحيح',
              fieldErrors: { phone: 'يرجى إدخال رقم هاتف مصري صحيح' },
            }),
            { status: 400, headers: { 'content-type': 'application/json' } },
          ),
      },
    );

    expect(errRes).toMatchObject({
      ok: false,
      status: 400,
      fieldErrors: { phone: 'يرجى إدخال رقم هاتف مصري صحيح' },
    });

    const gated = await fetchStudentHome({
      baseUrl: 'http://localhost:3000',
      fetch: async () =>
        new Response(JSON.stringify({ code: 'ONBOARDING_REQUIRED' }), {
          status: 403,
          headers: { 'content-type': 'application/json' },
        }),
    });
    expect(gated).toEqual({ state: 'onboarding_required' });
  });
});
