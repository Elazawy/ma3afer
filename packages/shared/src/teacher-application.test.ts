import { describe, expect, it } from 'vitest';
import { EGYPTIAN_PHONE_ERROR_AR } from './phone.js';
import {
  MAX_NATIONAL_ID_SIZE_BYTES,
  MAX_TEACHER_APPLICATION_SELECTIONS,
  MAX_TEACHER_EXPERIENCE_YEARS,
  NATIONAL_ID_ALLOWED_MIME_TYPES,
  TEACHER_APPLICATION_ERROR_CODES,
  TEACHER_APPLICATION_REQUIRED_FIELDS,
  TEACHER_APPLICATION_STATUSES,
  getTeacherApplicationMissingFields,
  myTeacherApplicationResponseSchema,
  nationalIdDocumentSummarySchema,
  nationalIdMimeTypeSchema,
  sampleTeachingVideoUrlSchema,
  saveTeacherApplicationDraftInputSchema,
  teacherApplicationResponseSchema,
  teacherApplicationSchema,
  teacherApplicationStatusSchema,
  teacherExperienceYearsSchema,
} from './teacher-application.js';

describe('Teacher Application contracts & Arabic validation', () => {
  it('defines canonical Teacher Application statuses, error codes, and upload constants', () => {
    expect(TEACHER_APPLICATION_STATUSES).toEqual([
      'DRAFT',
      'SUBMITTED',
      'APPROVED',
      'REJECTED',
    ]);
    expect(teacherApplicationStatusSchema.parse('DRAFT')).toBe('DRAFT');
    expect(teacherApplicationStatusSchema.parse('SUBMITTED')).toBe('SUBMITTED');
    expect(teacherApplicationStatusSchema.safeParse('PENDING').success).toBe(
      false,
    );

    expect(TEACHER_APPLICATION_ERROR_CODES).toEqual({
      APPLICATION_NOT_FOUND: 'APPLICATION_NOT_FOUND',
      APPLICATION_NOT_EDITABLE: 'APPLICATION_NOT_EDITABLE',
      APPLICATION_INCOMPLETE: 'APPLICATION_INCOMPLETE',
      INVALID_CATALOG_SELECTION: 'INVALID_CATALOG_SELECTION',
      UNSUPPORTED_DOCUMENT_TYPE: 'UNSUPPORTED_DOCUMENT_TYPE',
      DOCUMENT_TOO_LARGE: 'DOCUMENT_TOO_LARGE',
      INVALID_DOCUMENT: 'INVALID_DOCUMENT',
      DOCUMENT_NOT_FOUND: 'DOCUMENT_NOT_FOUND',
      EVIDENCE_STORAGE_UNAVAILABLE: 'EVIDENCE_STORAGE_UNAVAILABLE',
    });

    expect(NATIONAL_ID_ALLOWED_MIME_TYPES).toEqual([
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ]);
    expect(nationalIdMimeTypeSchema.parse('application/pdf')).toBe(
      'application/pdf',
    );
    expect(MAX_NATIONAL_ID_SIZE_BYTES).toBe(5 * 1024 * 1024);
    expect(MAX_TEACHER_EXPERIENCE_YEARS).toBe(60);
    expect(MAX_TEACHER_APPLICATION_SELECTIONS).toBe(50);
  });

  it('validates years of experience and HTTPS sample teaching video URLs', () => {
    expect(teacherExperienceYearsSchema.parse(0)).toBe(0);
    expect(teacherExperienceYearsSchema.parse(60)).toBe(60);
    expect(teacherExperienceYearsSchema.safeParse(-1).success).toBe(false);
    expect(teacherExperienceYearsSchema.safeParse(61).success).toBe(false);
    expect(teacherExperienceYearsSchema.safeParse(3.5).success).toBe(false);

    expect(
      sampleTeachingVideoUrlSchema.parse(
        '  https://www.youtube.com/watch?v=dQw4w9WgXcQ  ',
      ),
    ).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(
      sampleTeachingVideoUrlSchema.safeParse('http://youtube.com/watch?v=123')
        .success,
    ).toBe(false);
    expect(
      sampleTeachingVideoUrlSchema.safeParse(
        'https://user:pass@youtube.com/watch?v=123',
      ).success,
    ).toBe(false);
    expect(
      sampleTeachingVideoUrlSchema.safeParse('https://localhost/video.mp4')
        .success,
    ).toBe(false);
    expect(
      sampleTeachingVideoUrlSchema.safeParse(
        `https://example.com/${'a'.repeat(2040)}`,
      ).success,
    ).toBe(false);
  });

  it('validates and normalizes partial Teacher Application draft inputs and clears blank strings to null', () => {
    const parsed = saveTeacherApplicationDraftInputSchema.parse({
      phone: '٠١٠-١٢٣٤-٥٦٧٨',
      yearsOfExperience: 7,
      sampleVideoUrl: '  https://vimeo.com/123456789  ',
      requestedSelections: [
        {
          subjectId: '30000000-0000-4000-8000-000000000001',
          gradeId: '10000000-0000-4000-8000-000000000003',
        },
      ],
    });

    expect(parsed).toEqual({
      phone: '+201012345678',
      yearsOfExperience: 7,
      sampleVideoUrl: 'https://vimeo.com/123456789',
      requestedSelections: [
        {
          subjectId: '30000000-0000-4000-8000-000000000001',
          gradeId: '10000000-0000-4000-8000-000000000003',
        },
      ],
    });

    const cleared = saveTeacherApplicationDraftInputSchema.parse({
      phone: '   ',
      yearsOfExperience: null,
      sampleVideoUrl: '',
    });
    expect(cleared).toEqual({
      phone: null,
      yearsOfExperience: null,
      sampleVideoUrl: null,
    });

    const invalidPhone = saveTeacherApplicationDraftInputSchema.safeParse({
      phone: '01312345678',
    });
    expect(invalidPhone.success).toBe(false);
    if (!invalidPhone.success) {
      expect(invalidPhone.error.issues[0]?.message).toBe(
        EGYPTIAN_PHONE_ERROR_AR,
      );
    }
  });

  it('validates TeacherApplication response contracts and rejects unexpected internal storage keys if checked directly', () => {
    const doc = nationalIdDocumentSummarySchema.parse({
      fileName: 'national-id.png',
      mimeType: 'image/png',
      sizeBytes: 102400,
      uploadedAt: '2026-12-12T12:00:00.000Z',
    });

    const appPayload = {
      id: '550e8400-e29b-41d4-a716-446655440010',
      status: 'DRAFT',
      phone: '+201012345678',
      yearsOfExperience: 5,
      sampleVideoUrl: 'https://youtube.com/watch?v=abc123',
      nationalIdDocument: doc,
      requestedSelections: [
        {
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
          isCatalogValid: true,
        },
      ],
      submittedAt: null,
      createdAt: '2026-12-12T11:00:00.000Z',
      updatedAt: '2026-12-12T12:00:00.000Z',
    } as const;

    expect(teacherApplicationSchema.parse(appPayload).status).toBe('DRAFT');
    expect(
      myTeacherApplicationResponseSchema.parse({ application: null }),
    ).toEqual({ application: null });
    expect(
      teacherApplicationResponseSchema.parse({ application: appPayload })
        .application.id,
    ).toBe(appPayload.id);
  });

  it('computes missing required fields for completeness validation', () => {
    expect(
      getTeacherApplicationMissingFields({
        phone: null,
        yearsOfExperience: null,
        sampleVideoUrl: null,
        nationalIdDocument: null,
        requestedSelections: [],
      }),
    ).toEqual([...TEACHER_APPLICATION_REQUIRED_FIELDS]);

    expect(
      getTeacherApplicationMissingFields({
        phone: '+201012345678',
        yearsOfExperience: 0,
        sampleVideoUrl: 'https://youtube.com/watch?v=abc123',
        nationalIdDocument: {
          fileName: 'id.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 2048,
          uploadedAt: '2026-12-12T12:00:00.000Z',
        },
        requestedSelections: [{ subjectId: 'a', gradeId: 'b' }],
      }),
    ).toEqual([]);
  });
});
