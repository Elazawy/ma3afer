import type {
  AdminCourseActor,
  AdminCourseCounts,
  AdminCourseDetail,
  AdminCourseDetailResponse,
  AdminCourseListResponse,
  AdminCourseSummary,
  AdminCourseTeacher,
  AdminUnpublishReasonInput,
  RejectCourseInput,
} from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  approveAdminCourse,
  fetchAdminCourseDetail,
  fetchAdminCourses,
  rejectAdminCourse,
  republishAdminCourse,
  republishAdminCourseLecture,
  unpublishAdminCourse,
  unpublishAdminCourseLecture,
  type OpenApiAdminCourseActorDto,
  type OpenApiAdminCourseCountsDto,
  type OpenApiAdminCourseDetailDto,
  type OpenApiAdminCourseDetailResponseDto,
  type OpenApiAdminCourseListResponseDto,
  type OpenApiAdminCourseSummaryDto,
  type OpenApiAdminCourseTeacherDto,
  type OpenApiAdminUnpublishReasonDto,
  type OpenApiRejectCourseDto,
} from './admin-courses';

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
const SECTION_ID = '80000000-0000-4000-8000-000000000001';
const LECTURE_ID = '90000000-0000-4000-8000-000000000001';
const TEACHER_ID = 'b0000000-0000-4000-8000-000000000001';
const ADMIN_ID = 'b0000000-0000-4000-8000-000000000002';
const OFFERING_ID = '40000000-0000-4000-8000-000000000001';
const SUBJECT_ID = '30000000-0000-4000-8000-000000000001';
const GRADE_ID = '10000000-0000-4000-8000-000000000003';
const TRACK_ID = '20000000-0000-4000-8000-000000000003';

const sampleSummary: AdminCourseSummary = {
  id: COURSE_ID,
  title: 'فيزياء الثالث الثانوي',
  description: 'مراجعة شاملة',
  academicYear: '2026/2027',
  status: 'IN_REVIEW',
  subjectOfferingId: OFFERING_ID,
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
    email: 'teacher@mo3afer.com',
    displayName: 'أستاذ عمر',
    avatarUrl: null,
  },
  teacherApprovedCoursesCount: 2,
  sectionsCount: 1,
  lecturesCount: 1,
  unpublishedLecturesCount: 0,
  submittedAt: '2026-12-15T10:00:00.000Z',
  reviewedAt: null,
  rejectionReason: null,
  adminApprovedAt: null,
  publishedAt: null,
  unpublishedAt: null,
  unpublishedByRole: null,
  unpublishReason: null,
  createdAt: '2026-12-15T09:00:00.000Z',
  updatedAt: '2026-12-15T10:00:00.000Z',
};

const sampleDetail: AdminCourseDetail = {
  ...sampleSummary,
  reviewedBy: {
    id: ADMIN_ID,
    email: 'admin@mo3afer.com',
    displayName: 'مسؤول المنصة',
  },
  adminApprovedBy: null,
  unpublishedBy: null,
  sections: [
    {
      id: SECTION_ID,
      courseId: COURSE_ID,
      title: 'الوحدة الأولى',
      sortOrder: 1,
      lectures: [
        {
          id: LECTURE_ID,
          sectionId: SECTION_ID,
          title: 'الدرس التمهيدي',
          isFree: true,
          pricePiasters: null,
          sortOrder: 1,
          isPublished: true,
          unpublishedAt: null,
          unpublishReason: null,
          items: [],
          createdAt: '2026-12-15T09:10:00.000Z',
          updatedAt: '2026-12-15T09:10:00.000Z',
        },
      ],
      createdAt: '2026-12-15T09:05:00.000Z',
      updatedAt: '2026-12-15T09:10:00.000Z',
    },
  ],
};

describe('OpenAPI admin courses moderation contract & client', () => {
  it('keeps Admin Course moderation DTOs aligned with @ma3afer/shared', () => {
    expectTypeOf<OpenApiAdminCourseTeacherDto>().toEqualTypeOf<AdminCourseTeacher>();
    expectTypeOf<OpenApiAdminCourseActorDto>().toEqualTypeOf<AdminCourseActor>();
    expectTypeOf<OpenApiAdminCourseCountsDto>().toEqualTypeOf<AdminCourseCounts>();
    expectTypeOf<OpenApiAdminCourseSummaryDto>().toEqualTypeOf<AdminCourseSummary>();
    expectTypeOf<OpenApiAdminCourseDetailDto>().toEqualTypeOf<AdminCourseDetail>();
    expectTypeOf<OpenApiAdminCourseListResponseDto>().toEqualTypeOf<AdminCourseListResponse>();
    expectTypeOf<OpenApiAdminCourseDetailResponseDto>().toEqualTypeOf<AdminCourseDetailResponse>();
    expectTypeOf<OpenApiRejectCourseDto>().toEqualTypeOf<RejectCourseInput>();
    expectTypeOf<OpenApiAdminUnpublishReasonDto>().toEqualTypeOf<AdminUnpublishReasonInput>();
  });

  it('calls Admin Course queue, detail, review, unpublish, republish, and lecture moderation endpoints', async () => {
    const listResponse: AdminCourseListResponse = {
      courses: [sampleSummary],
      counts: { inReview: 1, published: 0, rejected: 0, unpublished: 0 },
    };
    const detailResponse: AdminCourseDetailResponse = { course: sampleDetail };

    expect(
      await fetchAdminCourses(
        { status: 'IN_REVIEW' },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              'http://localhost:3000/admin/courses?status=IN_REVIEW',
            );
            return new Response(JSON.stringify(listResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: listResponse });

    expect(
      await fetchAdminCourseDetail(COURSE_ID, {
        baseUrl: 'http://localhost:3000',
        fetch: async (input) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            `http://localhost:3000/admin/courses/${COURSE_ID}`,
          );
          return new Response(JSON.stringify(detailResponse), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      }),
    ).toEqual({ ok: true, data: detailResponse });

    expect(
      await approveAdminCourse(COURSE_ID, {
        baseUrl: 'http://localhost:3000',
        fetch: async (input, init) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            `http://localhost:3000/admin/courses/${COURSE_ID}/approve`,
          );
          expect(req?.method ?? init?.method).toBe('POST');
          return new Response(JSON.stringify(detailResponse), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      }),
    ).toEqual({ ok: true, data: detailResponse });

    expect(
      await rejectAdminCourse(
        COURSE_ID,
        { reason: 'تعديل الوصف' },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input, init) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/admin/courses/${COURSE_ID}/reject`,
            );
            expect(req?.method ?? init?.method).toBe('POST');
            return new Response(JSON.stringify(detailResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: detailResponse });

    expect(
      await unpublishAdminCourse(
        COURSE_ID,
        { reason: 'إيقاف مؤقت' },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/admin/courses/${COURSE_ID}/unpublish`,
            );
            return new Response(JSON.stringify(detailResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: detailResponse });

    expect(
      await republishAdminCourse(COURSE_ID, {
        baseUrl: 'http://localhost:3000',
        fetch: async (input) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            `http://localhost:3000/admin/courses/${COURSE_ID}/republish`,
          );
          return new Response(JSON.stringify(detailResponse), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      }),
    ).toEqual({ ok: true, data: detailResponse });

    expect(
      await unpublishAdminCourseLecture(
        COURSE_ID,
        LECTURE_ID,
        { reason: 'مراجعة المحاضرة' },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/admin/courses/${COURSE_ID}/lectures/${LECTURE_ID}/unpublish`,
            );
            return new Response(JSON.stringify(detailResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: detailResponse });

    expect(
      await republishAdminCourseLecture(COURSE_ID, LECTURE_ID, {
        baseUrl: 'http://localhost:3000',
        fetch: async (input) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            `http://localhost:3000/admin/courses/${COURSE_ID}/lectures/${LECTURE_ID}/republish`,
          );
          return new Response(JSON.stringify(detailResponse), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      }),
    ).toEqual({ ok: true, data: detailResponse });
  });
});
