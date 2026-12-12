import { describe, expect, it } from 'vitest';
import {
  CATALOG_ERROR_CODES,
  EGYPTIAN_GOVERNORATES,
  academicCatalogResponseSchema,
  adminGradesResponseSchema,
  adminSubjectOfferingsResponseSchema,
  adminSubjectsResponseSchema,
  adminTracksResponseSchema,
  associateGradeTrackInputSchema,
  catalogDeleteResponseSchema,
  catalogNameArSchema,
  catalogSlugSchema,
  catalogSortOrderSchema,
  createGradeInputSchema,
  createSubjectInputSchema,
  createSubjectOfferingInputSchema,
  createTrackInputSchema,
  egyptianGovernorateSchema,
  getGovernorateNameAr,
  gradeTrackDeleteResponseSchema,
  gradeTrackSubjectsResponseSchema,
  gradeWithOfferedSubjectsSchema,
  listSubjectOfferingsQuerySchema,
  subjectItemSchema,
  teachingCatalogResponseSchema,
  trackSystemSchema,
  updateGradeInputSchema,
  updateSubjectInputSchema,
  updateSubjectOfferingInputSchema,
  updateTrackInputSchema,
} from './catalog.js';

describe('Academic catalog & Egyptian governorates contracts', () => {
  it('includes all 27 Egyptian governorates with unique codes and Arabic names', () => {
    expect(EGYPTIAN_GOVERNORATES).toHaveLength(27);
    const codes = new Set(EGYPTIAN_GOVERNORATES.map((g) => g.code));
    expect(codes.size).toBe(27);

    expect(egyptianGovernorateSchema.parse('CAIRO')).toBe('CAIRO');
    expect(getGovernorateNameAr('CAIRO')).toBe('القاهرة');
    expect(getGovernorateNameAr('SOUTH_SINAI')).toBe('جنوب سيناء');
    expect(egyptianGovernorateSchema.safeParse('INVALID_GOV').success).toBe(
      false,
    );
  });

  it('validates TrackSystem and AcademicCatalogResponse payloads', () => {
    expect(trackSystemSchema.parse('GENERAL_SECONDARY')).toBe(
      'GENERAL_SECONDARY',
    );
    expect(trackSystemSchema.parse('BACCALAUREATE')).toBe('BACCALAUREATE');

    const payload = academicCatalogResponseSchema.parse({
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
    });

    expect(payload.grades).toHaveLength(1);
    expect(payload.grades[0]?.tracks[0]?.system).toBe('BACCALAUREATE');
  });

  it('validates Arabic catalog names (including parentheses, digits, and slashes) and normalizes slugs', () => {
    expect(CATALOG_ERROR_CODES.CATALOG_IN_USE).toBe('CATALOG_IN_USE');
    expect(CATALOG_ERROR_CODES.CATALOG_DUPLICATE).toBe('CATALOG_DUPLICATE');
    expect(CATALOG_ERROR_CODES.CATALOG_NOT_FOUND).toBe('CATALOG_NOT_FOUND');
    expect(CATALOG_ERROR_CODES.INVALID_GRADE_TRACK_PAIRING).toBe(
      'INVALID_GRADE_TRACK_PAIRING',
    );

    expect(
      catalogNameArSchema.parse('  البكالوريا المصرية (السنة التمهيدية)  '),
    ).toBe('البكالوريا المصرية (السنة التمهيدية)');
    expect(catalogNameArSchema.parse('فيزياء 1 / ميكانيكا - متقدم')).toBe(
      'فيزياء 1 / ميكانيكا - متقدم',
    );
    expect(catalogNameArSchema.safeParse('أ').success).toBe(false);
    expect(catalogNameArSchema.safeParse('Physics').success).toBe(false);

    expect(catalogSlugSchema.parse('  Physics-Sec-3 ')).toBe('physics-sec-3');
    expect(catalogSlugSchema.safeParse('a').success).toBe(false);
    expect(catalogSlugSchema.safeParse('bad slug!').success).toBe(false);
    expect(catalogSlugSchema.safeParse('-leading-dash').success).toBe(false);

    expect(catalogSortOrderSchema.parse(0)).toBe(0);
    expect(catalogSortOrderSchema.parse(10000)).toBe(10000);
    expect(catalogSortOrderSchema.safeParse(-1).success).toBe(false);
    expect(catalogSortOrderSchema.safeParse(10001).success).toBe(false);
  });

  it('validates Admin Grade, Track, and Grade-Track pairing inputs and requires non-empty updates', () => {
    const gradeCreate = createGradeInputSchema.parse({
      nameAr: '  الصف   الرابع  ',
    });
    expect(gradeCreate).toEqual({ nameAr: 'الصف الرابع' });

    expect(updateGradeInputSchema.safeParse({}).success).toBe(false);
    expect(updateGradeInputSchema.parse({ nameAr: 'الصف المعدّل' })).toEqual({
      nameAr: 'الصف المعدّل',
    });

    const trackCreate = createTrackInputSchema.parse({
      nameAr: 'مسار الذكاء الاصطناعي',
      slug: 'AI-Track',
      system: 'BACCALAUREATE',
      sortOrder: 12,
    });
    expect(trackCreate).toEqual({
      nameAr: 'مسار الذكاء الاصطناعي',
      slug: 'ai-track',
      system: 'BACCALAUREATE',
      sortOrder: 12,
    });

    expect(updateTrackInputSchema.safeParse({}).success).toBe(false);
    expect(
      updateTrackInputSchema.parse({ system: 'GENERAL_SECONDARY' }),
    ).toEqual({
      system: 'GENERAL_SECONDARY',
    });

    expect(
      associateGradeTrackInputSchema.parse({
        trackId: '20000000-0000-4000-8000-000000000007',
        sortOrder: 2,
      }),
    ).toEqual({
      trackId: '20000000-0000-4000-8000-000000000007',
      sortOrder: 2,
    });
    expect(
      associateGradeTrackInputSchema.safeParse({ trackId: 'not-a-uuid' })
        .success,
    ).toBe(false);
  });

  it('validates Subject and Subject Offering inputs, queries, and Admin/Public response payloads', () => {
    const subjectCreate = createSubjectInputSchema.parse({
      nameAr: '  الفيزياء   الحديثة ',
      slug: 'Physics',
      sortOrder: 1,
    });
    expect(subjectCreate).toEqual({
      nameAr: 'الفيزياء الحديثة',
      slug: 'physics',
      sortOrder: 1,
    });
    expect(updateSubjectInputSchema.safeParse({}).success).toBe(false);

    const offeringCreate = createSubjectOfferingInputSchema.parse({
      subjectId: '30000000-0000-4000-8000-000000000001',
      gradeId: '10000000-0000-4000-8000-000000000003',
      trackId: '20000000-0000-4000-8000-000000000003',
    });
    expect(offeringCreate.sortOrder).toBeUndefined();
    expect(updateSubjectOfferingInputSchema.safeParse({}).success).toBe(false);
    expect(updateSubjectOfferingInputSchema.parse({ sortOrder: 4 })).toEqual({
      sortOrder: 4,
    });

    expect(
      listSubjectOfferingsQuerySchema.parse({
        gradeId: '10000000-0000-4000-8000-000000000003',
      }),
    ).toEqual({ gradeId: '10000000-0000-4000-8000-000000000003' });

    const subject = subjectItemSchema.parse({
      id: '30000000-0000-4000-8000-000000000001',
      slug: 'physics',
      nameAr: 'الفيزياء',
      sortOrder: 1,
    });

    const publicSubjects = gradeTrackSubjectsResponseSchema.parse({
      grade: {
        id: '10000000-0000-4000-8000-000000000003',
        slug: 'secondary-3',
        nameAr: 'الصف الثالث الثانوي',
        sortOrder: 3,
      },
      track: {
        id: '20000000-0000-4000-8000-000000000003',
        slug: 'scientific-sciences',
        nameAr: 'علمي علوم',
        system: 'GENERAL_SECONDARY',
        sortOrder: 1,
      },
      subjects: [subject],
    });
    expect(publicSubjects.subjects).toHaveLength(1);

    expect(
      adminGradesResponseSchema.parse({
        grades: [
          {
            ...publicSubjects.grade,
            studentCount: 2,
            subjectOfferingCount: 1,
            tracks: [
              {
                ...publicSubjects.track,
                studentCount: 2,
                subjectOfferingCount: 1,
              },
            ],
          },
        ],
      }).grades[0]?.studentCount,
    ).toBe(2);

    expect(
      adminTracksResponseSchema.parse({
        tracks: [
          {
            ...publicSubjects.track,
            gradeCount: 1,
            studentCount: 2,
            subjectOfferingCount: 1,
          },
        ],
      }).tracks[0]?.gradeCount,
    ).toBe(1);

    expect(
      adminSubjectsResponseSchema.parse({
        subjects: [{ ...subject, offeringCount: 1 }],
      }).subjects[0]?.offeringCount,
    ).toBe(1);

    expect(
      adminSubjectOfferingsResponseSchema.parse({
        offerings: [
          {
            id: '40000000-0000-4000-8000-000000000001',
            subjectId: subject.id,
            gradeId: publicSubjects.grade.id,
            trackId: publicSubjects.track.id,
            sortOrder: 1,
            subject,
            grade: publicSubjects.grade,
            track: publicSubjects.track,
          },
        ],
      }).offerings,
    ).toHaveLength(1);

    expect(
      catalogDeleteResponseSchema.parse({
        deleted: true,
        id: subject.id,
      }),
    ).toEqual({ deleted: true, id: subject.id });

    expect(
      gradeTrackDeleteResponseSchema.parse({
        deleted: true,
        gradeId: publicSubjects.grade.id,
        trackId: publicSubjects.track.id,
      }),
    ).toEqual({
      deleted: true,
      gradeId: publicSubjects.grade.id,
      trackId: publicSubjects.track.id,
    });

    const teachingGrade = gradeWithOfferedSubjectsSchema.parse({
      ...publicSubjects.grade,
      subjects: [subject],
    });
    expect(
      teachingCatalogResponseSchema.parse({
        grades: [teachingGrade],
      }).grades[0]?.subjects,
    ).toEqual([subject]);
  });
});
