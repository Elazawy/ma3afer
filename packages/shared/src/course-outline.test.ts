import { describe, expect, it } from 'vitest';
import {
  COURSE_OUTLINE_ERROR_CODES,
  DEFAULT_MIN_LECTURE_PRICE_PIASTERS,
  FREE_PREVIEW_PRICE_FORBIDDEN_ERROR_AR,
  MAX_LECTURE_PRICE_PIASTERS,
  MAX_LECTURE_TITLE_LENGTH,
  MAX_SECTION_TITLE_LENGTH,
  MIN_LECTURE_TITLE_LENGTH,
  MIN_SECTION_TITLE_LENGTH,
  PAID_LECTURE_PRICE_REQUIRED_ERROR_AR,
  PLATFORM_SETTING_DEFAULT_ID,
  courseLectureMutationResponseSchema,
  courseLectureSchema,
  courseOutlineResponseSchema,
  courseSectionMutationResponseSchema,
  courseSectionSchema,
  createCourseSectionInputSchema,
  createSectionLectureInputSchema,
  formatMinLecturePriceErrorAr,
  formatPiastersToEgpString,
  parseEgpInputToPiasters,
  reorderCourseSectionsInputSchema,
  reorderSectionLecturesInputSchema,
  updateCourseSectionInputSchema,
  updateSectionLectureInputSchema,
} from './course-outline.js';

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
const SECTION_ID_1 = '80000000-0000-4000-8000-000000000001';
const SECTION_ID_2 = '80000000-0000-4000-8000-000000000002';
const LECTURE_ID_1 = '90000000-0000-4000-8000-000000000001';
const LECTURE_ID_2 = '90000000-0000-4000-8000-000000000002';

const SAMPLE_FREE_LECTURE = {
  id: LECTURE_ID_1,
  sectionId: SECTION_ID_1,
  title: 'مقدمة التيار الكهربي',
  isFree: true,
  pricePiasters: null,
  sortOrder: 1,
  isPublished: true,
  unpublishedAt: null,
  unpublishReason: null,
  items: [],
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
};

const SAMPLE_PAID_LECTURE = {
  id: LECTURE_ID_2,
  sectionId: SECTION_ID_1,
  title: 'قانون أوم للدائرة المغلقة',
  isFree: false,
  pricePiasters: 2500,
  sortOrder: 2,
  isPublished: true,
  unpublishedAt: null,
  unpublishReason: null,
  items: [],
  createdAt: '2026-12-14T10:05:00.000Z',
  updatedAt: '2026-12-14T10:05:00.000Z',
};

const SAMPLE_SECTION = {
  id: SECTION_ID_1,
  courseId: COURSE_ID,
  title: 'الوحدة الأولى: الكهربية التيارية',
  sortOrder: 1,
  lectures: [SAMPLE_FREE_LECTURE, SAMPLE_PAID_LECTURE],
  createdAt: '2026-12-14T09:55:00.000Z',
  updatedAt: '2026-12-14T10:05:00.000Z',
};

describe('Course outline domain contracts & EGP/piaster helpers', () => {
  it('exposes canonical constants, error codes, and minimum price formatter', () => {
    expect(PLATFORM_SETTING_DEFAULT_ID).toBe('default');
    expect(DEFAULT_MIN_LECTURE_PRICE_PIASTERS).toBe(1000);
    expect(MAX_LECTURE_PRICE_PIASTERS).toBe(2_147_483_647);
    expect(MIN_SECTION_TITLE_LENGTH).toBe(2);
    expect(MAX_SECTION_TITLE_LENGTH).toBe(160);
    expect(MIN_LECTURE_TITLE_LENGTH).toBe(2);
    expect(MAX_LECTURE_TITLE_LENGTH).toBe(160);

    expect(COURSE_OUTLINE_ERROR_CODES).toEqual({
      SECTION_NOT_FOUND: 'SECTION_NOT_FOUND',
      LECTURE_NOT_FOUND: 'LECTURE_NOT_FOUND',
      INVALID_REORDER_IDS: 'INVALID_REORDER_IDS',
      LECTURE_PRICE_BELOW_MINIMUM: 'LECTURE_PRICE_BELOW_MINIMUM',
      INVALID_LECTURE_PRICING: 'INVALID_LECTURE_PRICING',
    });

    const msg = formatMinLecturePriceErrorAr(2550);
    expect(msg).toContain('25.50');
    expect(msg).toContain('2550');
  });

  it('formats integer piasters to EGP display strings without trailing .00 on whole pounds', () => {
    expect(formatPiastersToEgpString(1000)).toBe('10');
    expect(formatPiastersToEgpString(1050)).toBe('10.50');
    expect(formatPiastersToEgpString(1005)).toBe('10.05');
    expect(formatPiastersToEgpString(2500)).toBe('25');
    expect(formatPiastersToEgpString(50)).toBe('0.50');
  });

  it('parses ASCII and Arabic-Indic EGP price strings to exact integer piasters and rejects invalid inputs', () => {
    expect(parseEgpInputToPiasters('10')).toEqual({ ok: true, piasters: 1000 });
    expect(parseEgpInputToPiasters(' 25.5 ')).toEqual({
      ok: true,
      piasters: 2550,
    });
    expect(parseEgpInputToPiasters('19.99')).toEqual({
      ok: true,
      piasters: 1999,
    });
    expect(parseEgpInputToPiasters('١٥٫٧٥')).toEqual({
      ok: true,
      piasters: 1575,
    });
    expect(parseEgpInputToPiasters('٠.٥٠')).toEqual({
      ok: true,
      piasters: 50,
    });

    expect(parseEgpInputToPiasters('   ')).toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(parseEgpInputToPiasters('0')).toEqual({
      ok: false,
      reason: 'not_positive',
    });
    expect(parseEgpInputToPiasters('0.00')).toEqual({
      ok: false,
      reason: 'not_positive',
    });
    expect(parseEgpInputToPiasters('-10')).toEqual({
      ok: false,
      reason: 'not_positive',
    });
    expect(parseEgpInputToPiasters('12.345')).toEqual({
      ok: false,
      reason: 'sub_piaster',
    });
    expect(parseEgpInputToPiasters('12.340')).toEqual({
      ok: false,
      reason: 'sub_piaster',
    });
    expect(parseEgpInputToPiasters('abc')).toEqual({
      ok: false,
      reason: 'invalid_format',
    });
    expect(parseEgpInputToPiasters('10.')).toEqual({
      ok: false,
      reason: 'invalid_format',
    });
    expect(parseEgpInputToPiasters('30000000')).toEqual({
      ok: false,
      reason: 'overflow',
    });
  });

  it('validates Section create, update, and reorder schemas', () => {
    expect(
      createCourseSectionInputSchema.parse({ title: '  الفصل   الأول  ' }),
    ).toEqual({ title: 'الفصل الأول' });
    expect(
      createCourseSectionInputSchema.safeParse({ title: 'أ' }).success,
    ).toBe(false);
    expect(
      createCourseSectionInputSchema.safeParse({
        title: 'أ'.repeat(MAX_SECTION_TITLE_LENGTH + 1),
      }).success,
    ).toBe(false);

    expect(updateCourseSectionInputSchema.safeParse({}).success).toBe(false);
    expect(
      updateCourseSectionInputSchema.parse({ title: '  الفصل المحدّث  ' }),
    ).toEqual({ title: 'الفصل المحدّث' });

    expect(
      reorderCourseSectionsInputSchema.parse({
        sectionIds: [SECTION_ID_2, SECTION_ID_1],
      }),
    ).toEqual({ sectionIds: [SECTION_ID_2, SECTION_ID_1] });
    expect(
      reorderCourseSectionsInputSchema.safeParse({ sectionIds: [] }).success,
    ).toBe(false);
    expect(
      reorderCourseSectionsInputSchema.safeParse({
        sectionIds: [SECTION_ID_1, SECTION_ID_1],
      }).success,
    ).toBe(false);
  });

  it('validates Lecture create, update, and reorder schemas for Free Previews and paid piasters', () => {
    expect(
      createSectionLectureInputSchema.parse({
        title: '  محاضرة   تمهيدية  ',
        isFree: true,
      }),
    ).toEqual({
      title: 'محاضرة تمهيدية',
      isFree: true,
    });

    expect(
      createSectionLectureInputSchema.parse({
        title: 'محاضرة مدفوعة',
        isFree: false,
        pricePiasters: 1500,
      }),
    ).toEqual({
      title: 'محاضرة مدفوعة',
      isFree: false,
      pricePiasters: 1500,
    });

    const freeWithPrice = createSectionLectureInputSchema.safeParse({
      title: 'معاينة بسعر',
      isFree: true,
      pricePiasters: 1000,
    });
    expect(freeWithPrice.success).toBe(false);
    if (!freeWithPrice.success) {
      expect(freeWithPrice.error.issues[0]?.message).toBe(
        FREE_PREVIEW_PRICE_FORBIDDEN_ERROR_AR,
      );
    }

    const paidWithoutPrice = createSectionLectureInputSchema.safeParse({
      title: 'مدفوعة بلا سعر',
      isFree: false,
      pricePiasters: null,
    });
    expect(paidWithoutPrice.success).toBe(false);
    if (!paidWithoutPrice.success) {
      expect(paidWithoutPrice.error.issues[0]?.message).toBe(
        PAID_LECTURE_PRICE_REQUIRED_ERROR_AR,
      );
    }

    expect(
      createSectionLectureInputSchema.safeParse({
        title: 'سعر كسري',
        isFree: false,
        pricePiasters: 1000.5,
      }).success,
    ).toBe(false);

    expect(
      createSectionLectureInputSchema.safeParse({
        title: 'سعر صفري',
        isFree: false,
        pricePiasters: 0,
      }).success,
    ).toBe(false);

    expect(updateSectionLectureInputSchema.safeParse({}).success).toBe(false);
    expect(
      updateSectionLectureInputSchema.safeParse({
        isFree: true,
        pricePiasters: 1000,
      }).success,
    ).toBe(false);
    expect(
      updateSectionLectureInputSchema.safeParse({
        isFree: false,
        pricePiasters: null,
      }).success,
    ).toBe(false);
    expect(
      updateSectionLectureInputSchema.parse({
        title: 'عنوان محاضرة معدّل',
      }),
    ).toEqual({ title: 'عنوان محاضرة معدّل' });

    expect(
      reorderSectionLecturesInputSchema.parse({
        lectureIds: [LECTURE_ID_2, LECTURE_ID_1],
      }),
    ).toEqual({ lectureIds: [LECTURE_ID_2, LECTURE_ID_1] });
    expect(
      reorderSectionLecturesInputSchema.safeParse({
        lectureIds: [LECTURE_ID_1, LECTURE_ID_1],
      }).success,
    ).toBe(false);
  });

  it('validates wire schemas for Sections, Lectures, and outline mutation responses', () => {
    expect(courseLectureSchema.parse(SAMPLE_FREE_LECTURE)).toEqual(
      SAMPLE_FREE_LECTURE,
    );
    expect(courseLectureSchema.parse(SAMPLE_PAID_LECTURE)).toEqual(
      SAMPLE_PAID_LECTURE,
    );
    expect(
      courseLectureSchema.safeParse({
        ...SAMPLE_FREE_LECTURE,
        pricePiasters: 1000,
      }).success,
    ).toBe(false);
    expect(
      courseLectureSchema.safeParse({
        ...SAMPLE_PAID_LECTURE,
        pricePiasters: null,
      }).success,
    ).toBe(false);

    expect(courseSectionSchema.parse(SAMPLE_SECTION)).toEqual(SAMPLE_SECTION);
    expect(
      courseSectionMutationResponseSchema.parse({
        section: SAMPLE_SECTION,
        sections: [SAMPLE_SECTION],
      }),
    ).toEqual({
      section: SAMPLE_SECTION,
      sections: [SAMPLE_SECTION],
    });
    expect(
      courseLectureMutationResponseSchema.parse({
        lecture: SAMPLE_FREE_LECTURE,
        sections: [SAMPLE_SECTION],
      }),
    ).toEqual({
      lecture: SAMPLE_FREE_LECTURE,
      sections: [SAMPLE_SECTION],
    });
    expect(
      courseOutlineResponseSchema.parse({
        sections: [SAMPLE_SECTION],
      }),
    ).toEqual({
      sections: [SAMPLE_SECTION],
    });
  });
});
