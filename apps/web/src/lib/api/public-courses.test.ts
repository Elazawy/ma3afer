import type {
  PublicCourse,
  PublicCourseDetailResponse,
  PublicCourseLecture,
  PublicCourseLectureAttachmentSummary,
  PublicCourseLectureDetailResponse,
  PublicCourseLectureItem,
  PublicCourseLectureQuizSummary,
  PublicCourseLectureVideoSummary,
  PublicCourseSection,
  PublicCourseSectionSummary,
  PublicCourseTeacher,
} from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import {
  fetchPublicCourse,
  fetchPublicCourseLecture,
  type OpenApiPublicCourseDetailResponseDto,
  type OpenApiPublicCourseDto,
  type OpenApiPublicCourseLectureAttachmentSummaryDto,
  type OpenApiPublicCourseLectureDetailResponseDto,
  type OpenApiPublicCourseLectureDto,
  type OpenApiPublicCourseLectureItemDto,
  type OpenApiPublicCourseLectureQuizSummaryDto,
  type OpenApiPublicCourseLectureVideoSummaryDto,
  type OpenApiPublicCourseSectionDto,
  type OpenApiPublicCourseSectionSummaryDto,
  type OpenApiPublicCourseTeacherDto,
} from './public-courses';

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
const SECTION_ID = '80000000-0000-4000-8000-000000000001';
const LECTURE_ID = '90000000-0000-4000-8000-000000000001';
const ITEM_ID = 'a0000000-0000-4000-8000-000000000001';
const TEACHER_ID = 'b0000000-0000-4000-8000-000000000001';
const OFFERING_ID = '40000000-0000-4000-8000-000000000001';
const SUBJECT_ID = '30000000-0000-4000-8000-000000000001';
const GRADE_ID = '10000000-0000-4000-8000-000000000003';
const TRACK_ID = '20000000-0000-4000-8000-000000000003';

const samplePublicLecture: PublicCourseLecture = {
  id: LECTURE_ID,
  sectionId: SECTION_ID,
  title: 'الدرس التمهيدي',
  isFree: true,
  pricePiasters: null,
  sortOrder: 1,
  items: [
    {
      id: ITEM_ID,
      type: 'VIDEO',
      title: 'مقدمة المادة',
      sortOrder: 1,
      video: { durationSeconds: 420, isReady: true },
      attachment: null,
      quiz: null,
    },
  ],
};

const samplePublicCourseDetail: PublicCourseDetailResponse = {
  course: {
    id: COURSE_ID,
    title: 'الفيزياء الحديثة — المراجعة الشاملة',
    description: 'شرح شامل لوحدات المنهج.',
    academicYear: '2026/2027',
    publishedAt: '2026-12-15T11:00:00.000Z',
    subjectOffering: {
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
        system: 'GENERAL_SECONDARY',
        sortOrder: 3,
      },
    },
    teacher: {
      id: TEACHER_ID,
      displayName: 'أستاذ عمر',
      hasPublicProfile: true,
      avatarUrl: null,
    },
  },
  packages: [],
  sections: [
    {
      id: SECTION_ID,
      title: 'الوحدة الأولى: الكهربية',
      sortOrder: 1,
      lectures: [samplePublicLecture],
    },
  ],
};

describe('OpenAPI public courses contract & client', () => {
  it('keeps Public Course DTOs aligned with @ma3afer/shared', () => {
    expectTypeOf<OpenApiPublicCourseTeacherDto>().toEqualTypeOf<PublicCourseTeacher>();
    expectTypeOf<OpenApiPublicCourseLectureVideoSummaryDto>().toEqualTypeOf<PublicCourseLectureVideoSummary>();
    expectTypeOf<OpenApiPublicCourseLectureAttachmentSummaryDto>().toEqualTypeOf<PublicCourseLectureAttachmentSummary>();
    expectTypeOf<OpenApiPublicCourseLectureQuizSummaryDto>().toEqualTypeOf<PublicCourseLectureQuizSummary>();
    expectTypeOf<OpenApiPublicCourseLectureItemDto>().toEqualTypeOf<PublicCourseLectureItem>();
    expectTypeOf<OpenApiPublicCourseLectureDto>().toEqualTypeOf<PublicCourseLecture>();
    expectTypeOf<OpenApiPublicCourseSectionDto>().toEqualTypeOf<PublicCourseSection>();
    expectTypeOf<OpenApiPublicCourseDto>().toEqualTypeOf<PublicCourse>();
    expectTypeOf<OpenApiPublicCourseDetailResponseDto>().toEqualTypeOf<PublicCourseDetailResponse>();
    expectTypeOf<OpenApiPublicCourseSectionSummaryDto>().toEqualTypeOf<PublicCourseSectionSummary>();
    expectTypeOf<OpenApiPublicCourseLectureDetailResponseDto>().toEqualTypeOf<PublicCourseLectureDetailResponse>();
  });

  it('fetches public Course & Lecture outlines, pre-validates UUIDs, and maps 404/error states', async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    expect(await fetchPublicCourse('not-a-uuid', { fetch: fetchSpy })).toEqual({
      state: 'not_found',
    });
    expect(
      await fetchPublicCourseLecture(COURSE_ID, 'not-a-uuid', {
        fetch: fetchSpy,
      }),
    ).toEqual({ state: 'not_found' });
    expect(fetchSpy).not.toHaveBeenCalled();

    expect(
      await fetchPublicCourse(COURSE_ID, {
        baseUrl: 'http://localhost:3000',
        fetch: async (input) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            `http://localhost:3000/courses/${COURSE_ID}`,
          );
          return new Response(JSON.stringify(samplePublicCourseDetail), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      }),
    ).toEqual({ state: 'ok', data: samplePublicCourseDetail });

    expect(
      await fetchPublicCourse(COURSE_ID, {
        baseUrl: 'http://localhost:3000',
        fetch: async () => new Response(null, { status: 404 }),
      }),
    ).toEqual({ state: 'not_found' });

    expect(
      await fetchPublicCourse(COURSE_ID, {
        baseUrl: 'http://localhost:3000',
        fetch: async () => new Response('boom', { status: 503 }),
      }),
    ).toEqual({ state: 'error' });

    const lectureDetailPayload: PublicCourseLectureDetailResponse = {
      courseId: COURSE_ID,
      section: {
        id: SECTION_ID,
        title: 'الوحدة الأولى: الكهربية',
        sortOrder: 1,
      },
      lecture: samplePublicLecture,
    };
    expect(
      await fetchPublicCourseLecture(COURSE_ID, LECTURE_ID, {
        baseUrl: 'http://localhost:3000',
        fetch: async (input) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            `http://localhost:3000/courses/${COURSE_ID}/lectures/${LECTURE_ID}`,
          );
          return new Response(JSON.stringify(lectureDetailPayload), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      }),
    ).toEqual({ state: 'ok', data: lectureDetailPayload });
  });
});
