import { describe, expect, it } from 'vitest';
import {
  COURSE_ERROR_CODES,
  COURSE_STATUSES,
  MAX_COURSE_DESCRIPTION_LENGTH,
  MAX_COURSE_TITLE_LENGTH,
  MIN_COURSE_TITLE_LENGTH,
  academicYearSchema,
  createCourseDraftInputSchema,
  getSuggestedAcademicYears,
  isValidAcademicYear,
  teacherCourseDetailResponseSchema,
  teacherCourseMutationResponseSchema,
  teacherCoursesResponseSchema,
  updateCourseDraftInputSchema,
} from './courses.js';

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
const OFFERING_ID = '40000000-0000-4000-8000-000000000001';
const SUBJECT_ID = '30000000-0000-4000-8000-000000000001';
const GRADE_ID = '10000000-0000-4000-8000-000000000003';
const TRACK_ID = '20000000-0000-4000-8000-000000000003';

const sampleOffering = {
  id: OFFERING_ID,
  subjectId: SUBJECT_ID,
  gradeId: GRADE_ID,
  trackId: TRACK_ID,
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
  track: {
    id: TRACK_ID,
    slug: 'scientific-sciences',
    nameAr: 'علمي علوم',
    system: 'GENERAL_SECONDARY' as const,
    sortOrder: 3,
  },
};

const sampleCourse = {
  id: COURSE_ID,
  title: 'الفيزياء الحديثة — المراجعة الشاملة',
  description: 'شرح كامل لوحدة الفيزياء الحديثة مع تدريبات.',
  academicYear: '2026/2027',
  status: 'DRAFT' as const,
  subjectOfferingId: OFFERING_ID,
  subjectOffering: sampleOffering,
  submittedAt: null,
  reviewedAt: null,
  rejectionReason: null,
  adminApprovedAt: null,
  publishedAt: null,
  unpublishedAt: null,
  unpublishedByRole: null,
  unpublishReason: null,
  createdAt: '2026-12-13T18:00:00.000Z',
  updatedAt: '2026-12-13T18:00:00.000Z',
};

describe('Course domain contracts & Academic Year helpers', () => {
  it('exposes canonical Course statuses and error codes', () => {
    expect(COURSE_STATUSES).toEqual([
      'DRAFT',
      'IN_REVIEW',
      'PUBLISHED',
      'REJECTED',
      'UNPUBLISHED',
    ]);
    expect(COURSE_ERROR_CODES).toEqual({
      COURSE_NOT_FOUND: 'COURSE_NOT_FOUND',
      INVALID_SUBJECT_OFFERING: 'INVALID_SUBJECT_OFFERING',
      TEACHING_PERMISSION_REQUIRED: 'TEACHING_PERMISSION_REQUIRED',
      COURSE_NOT_EDITABLE: 'COURSE_NOT_EDITABLE',
      COURSE_PRICE_BELOW_MINIMUM: 'COURSE_PRICE_BELOW_MINIMUM',
      COURSE_INVALID_STATUS_TRANSITION: 'COURSE_INVALID_STATUS_TRANSITION',
      COURSE_REPUBLISH_FORBIDDEN: 'COURSE_REPUBLISH_FORBIDDEN',
      LECTURE_ALREADY_UNPUBLISHED: 'LECTURE_ALREADY_UNPUBLISHED',
      LECTURE_ALREADY_PUBLISHED: 'LECTURE_ALREADY_PUBLISHED',
    });
  });

  it('validates consecutive YYYY/YYYY Academic Years and rejects malformed or out-of-range values', () => {
    expect(academicYearSchema.parse('2026/2027')).toBe('2026/2027');
    expect(academicYearSchema.parse('  2026/2027  ')).toBe('2026/2027');
    expect(isValidAcademicYear('2026/2027')).toBe(true);
    expect(isValidAcademicYear('2020/2021')).toBe(true);
    expect(isValidAcademicYear('2099/2100')).toBe(true);

    for (const invalid of [
      '2026/2028',
      '2027/2026',
      '2026/2026',
      '2026',
      '2026-2027',
      'abcd/efgh',
      '1999/2000',
      '2100/2101',
      '',
    ]) {
      expect(isValidAcademicYear(invalid)).toBe(false);
      expect(academicYearSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it('suggests Academic Years anchored to Egypt July/August school cycle', () => {
    expect(
      getSuggestedAcademicYears(new Date('2026-12-13T12:00:00.000Z')),
    ).toEqual(['2026/2027', '2027/2028', '2028/2029']);
    expect(
      getSuggestedAcademicYears(new Date('2027-03-15T12:00:00.000Z')),
    ).toEqual(['2026/2027', '2027/2028', '2028/2029']);
    expect(
      getSuggestedAcademicYears(new Date('2027-07-01T00:00:00.000Z')),
    ).toEqual(['2027/2028', '2028/2029', '2029/2030']);
  });

  it('validates and normalizes createCourseDraftInputSchema', () => {
    const parsed = createCourseDraftInputSchema.parse({
      subjectOfferingId: OFFERING_ID,
      academicYear: ' 2026/2027 ',
      title: '  الفيزياء   الكهربية  ',
      description: '   ',
      teacherId: 'ignored-by-zod',
    });
    expect(parsed).toEqual({
      subjectOfferingId: OFFERING_ID,
      academicYear: '2026/2027',
      title: 'الفيزياء الكهربية',
      description: null,
    });

    const withDescription = createCourseDraftInputSchema.parse({
      subjectOfferingId: OFFERING_ID,
      academicYear: '2026/2027',
      title: 'أساسيات التفاضل',
      description: '  وصف مختصر للكورس  ',
    });
    expect(withDescription.description).toBe('وصف مختصر للكورس');

    expect(
      createCourseDraftInputSchema.safeParse({
        subjectOfferingId: OFFERING_ID,
        academicYear: '2026/2027',
        title: 'أب',
      }).success,
    ).toBe(false);

    expect(
      createCourseDraftInputSchema.safeParse({
        subjectOfferingId: OFFERING_ID,
        academicYear: '2026/2027',
        title: 'أ'.repeat(MAX_COURSE_TITLE_LENGTH + 1),
      }).success,
    ).toBe(false);

    expect(
      createCourseDraftInputSchema.safeParse({
        subjectOfferingId: OFFERING_ID,
        academicYear: '2026/2027',
        title: 'عنوان صحيح للكورس',
        description: 'أ'.repeat(MAX_COURSE_DESCRIPTION_LENGTH + 1),
      }).success,
    ).toBe(false);

    expect(
      createCourseDraftInputSchema.safeParse({
        subjectOfferingId: 'invalid-uuid',
        academicYear: '2026/2027',
        title: 'عنوان صحيح للكورس',
      }).success,
    ).toBe(false);

    expect(MIN_COURSE_TITLE_LENGTH).toBe(3);
  });

  it('validates partial updates and rejects empty payloads in updateCourseDraftInputSchema', () => {
    expect(updateCourseDraftInputSchema.safeParse({}).success).toBe(false);
    expect(
      updateCourseDraftInputSchema.parse({ title: '  عنوان محدّث  ' }),
    ).toEqual({ title: 'عنوان محدّث' });
    expect(updateCourseDraftInputSchema.parse({ description: null })).toEqual({
      description: null,
    });
    expect(updateCourseDraftInputSchema.parse({ description: '   ' })).toEqual({
      description: null,
    });
    expect(
      updateCourseDraftInputSchema.parse({
        subjectOfferingId: OFFERING_ID,
        academicYear: '2027/2028',
      }),
    ).toEqual({
      subjectOfferingId: OFFERING_ID,
      academicYear: '2027/2028',
    });
  });

  it('validates Teacher Course response schemas', () => {
    expect(
      teacherCoursesResponseSchema.parse({
        courses: [sampleCourse],
        permittedOfferings: [sampleOffering],
        approvedCoursesCount: 0,
      }),
    ).toEqual({
      courses: [sampleCourse],
      permittedOfferings: [sampleOffering],
      approvedCoursesCount: 0,
    });

    expect(
      teacherCourseDetailResponseSchema.parse({
        course: sampleCourse,
        permittedOfferings: [sampleOffering],
        sections: [],
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 2,
      }),
    ).toEqual({
      course: sampleCourse,
      permittedOfferings: [sampleOffering],
      sections: [],
      packages: [],
      minLecturePricePiasters: 1000,
      approvedCoursesCount: 2,
    });

    expect(
      teacherCourseMutationResponseSchema.parse({
        course: sampleCourse,
      }),
    ).toEqual({
      course: sampleCourse,
    });
  });
});
