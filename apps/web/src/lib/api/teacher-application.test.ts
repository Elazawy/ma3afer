import type {
  TeacherApplication,
  TeachingCatalogResponse,
} from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  returnTeacherApplicationToDraft,
  type OpenApiTeacherApplicationDto,
  type OpenApiTeachingCatalogResponseDto,
} from './teacher-application';

describe('OpenAPI teacher application contract alignment', () => {
  it('keeps generated TeacherApplication DTOs aligned with @ma3afer/shared', () => {
    expectTypeOf<OpenApiTeacherApplicationDto>().toEqualTypeOf<TeacherApplication>();
    expectTypeOf<OpenApiTeachingCatalogResponseDto>().toEqualTypeOf<TeachingCatalogResponse>();
  });

  it('calls POST /teacher/application/return-to-draft and parses returned DRAFT application', async () => {
    const draftApplication: TeacherApplication = {
      id: '550e8400-e29b-41d4-a716-446655440010',
      status: 'DRAFT',
      phone: '+201012345678',
      yearsOfExperience: 5,
      sampleVideoUrl: 'https://www.youtube.com/watch?v=demo',
      nationalIdDocument: null,
      requestedSelections: [],
      submittedAt: null,
      phoneVerified: false,
      phoneVerifiedAt: null,
      reviewedAt: '2026-12-12T11:00:00.000Z',
      rejectionReason: 'يرجى توضيح صورة البطاقة.',
      createdAt: '2026-12-12T10:00:00.000Z',
      updatedAt: '2026-12-12T11:05:00.000Z',
    };

    const result = await returnTeacherApplicationToDraft({
      baseUrl: 'http://localhost:3000',
      fetch: async (input, init) => {
        const req = input instanceof Request ? input : null;
        expect(req ? req.url : String(input)).toBe(
          'http://localhost:3000/teacher/application/return-to-draft',
        );
        expect(req?.method ?? init?.method).toBe('POST');
        return new Response(JSON.stringify({ application: draftApplication }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });

    expect(result).toEqual({ ok: true, data: draftApplication });
  });
});
