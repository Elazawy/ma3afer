import { describe, expect, it } from 'vitest';
import {
  ADMIN_COURSE_FILTER_STATUSES,
  COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD,
  COURSE_MODERATION_REASON_MAX_LENGTH_ERROR_AR,
  COURSE_REJECTION_REASON_REQUIRED_ERROR_AR,
  MAX_COURSE_MODERATION_REASON_LENGTH,
  adminCourseDetailResponseSchema,
  adminCourseListResponseSchema,
  adminUnpublishReasonInputSchema,
  listAdminCoursesQuerySchema,
  publicCourseDetailResponseSchema,
  publicCourseLectureDetailResponseSchema,
  rejectCourseInputSchema,
} from './course-moderation.js';

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
const SECTION_ID = '80000000-0000-4000-8000-000000000001';
const LECTURE_ID = '90000000-0000-4000-8000-000000000001';
const ITEM_ID = 'a0000000-0000-4000-8000-000000000001';
const TEACHER_ID = 'b0000000-0000-4000-8000-000000000001';
const ADMIN_ID = 'b0000000-0000-4000-8000-000000000002';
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

const samplePublicLecture = {
  id: LECTURE_ID,
  sectionId: SECTION_ID,
  title: 'الدرس التمهيدي',
  isFree: true,
  pricePiasters: null,
  sortOrder: 1,
  items: [
    {
      id: ITEM_ID,
      type: 'VIDEO' as const,
      title: 'مقدمة الفيزياء',
      sortOrder: 1,
      video: { durationSeconds: 420, isReady: true },
      attachment: null,
      quiz: null,
    },
  ],
};

describe('Course moderation & public Course domain contracts', () => {
  it('exposes canonical threshold, statuses, and validation limits', () => {
    expect(COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD).toBe(3);
    expect(MAX_COURSE_MODERATION_REASON_LENGTH).toBe(1000);
    expect(ADMIN_COURSE_FILTER_STATUSES).toEqual([
      'IN_REVIEW',
      'PUBLISHED',
      'REJECTED',
      'UNPUBLISHED',
    ]);
    expect(COURSE_REJECTION_REASON_REQUIRED_ERROR_AR.length).toBeGreaterThan(0);
    expect(COURSE_MODERATION_REASON_MAX_LENGTH_ERROR_AR).toContain('1000');
  });

  it('validates Admin list query, rejection reason, and optional unpublish reason inputs', () => {
    expect(listAdminCoursesQuerySchema.parse({})).toEqual({});
    expect(listAdminCoursesQuerySchema.parse({ status: 'IN_REVIEW' })).toEqual({
      status: 'IN_REVIEW',
    });
    expect(
      listAdminCoursesQuerySchema.safeParse({ status: 'DRAFT' }).success,
    ).toBe(false);

    expect(
      rejectCourseInputSchema.parse({
        reason: '  يرجى إضافة شرح أوضح للوحدة الأولى  ',
      }),
    ).toEqual({
      reason: 'يرجى إضافة شرح أوضح للوحدة الأولى',
    });
    expect(rejectCourseInputSchema.safeParse({ reason: '   ' }).success).toBe(
      false,
    );
    expect(
      rejectCourseInputSchema.safeParse({
        reason: 'أ'.repeat(MAX_COURSE_MODERATION_REASON_LENGTH + 1),
      }).success,
    ).toBe(false);

    expect(adminUnpublishReasonInputSchema.parse({})).toEqual({});
    expect(adminUnpublishReasonInputSchema.parse({ reason: '   ' })).toEqual({
      reason: null,
    });
    expect(
      adminUnpublishReasonInputSchema.parse({
        reason: '  مخالفة سياسات المحتوى  ',
      }),
    ).toEqual({
      reason: 'مخالفة سياسات المحتوى',
    });
    expect(
      adminUnpublishReasonInputSchema.safeParse({
        reason: 'أ'.repeat(MAX_COURSE_MODERATION_REASON_LENGTH + 1),
      }).success,
    ).toBe(false);
  });

  it('validates Admin Course moderation list and detail payloads', () => {
    const summary = {
      id: COURSE_ID,
      title: 'الفيزياء الحديثة',
      description: 'مراجعة شاملة',
      academicYear: '2026/2027',
      status: 'IN_REVIEW' as const,
      subjectOfferingId: OFFERING_ID,
      subjectOffering: sampleOffering,
      teacher: {
        id: TEACHER_ID,
        email: 'teacher@mo3afer.com',
        displayName: 'أستاذ عمر',
        avatarUrl: null,
      },
      teacherApprovedCoursesCount: 2,
      sectionsCount: 1,
      lecturesCount: 2,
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

    expect(
      adminCourseListResponseSchema.parse({
        courses: [summary],
        counts: { inReview: 1, published: 0, rejected: 0, unpublished: 0 },
      }).courses,
    ).toHaveLength(1);

    const detail = {
      ...summary,
      status: 'PUBLISHED' as const,
      reviewedAt: '2026-12-15T11:00:00.000Z',
      adminApprovedAt: '2026-12-15T11:00:00.000Z',
      publishedAt: '2026-12-15T11:00:00.000Z',
      reviewedBy: {
        id: ADMIN_ID,
        email: 'admin@mo3afer.com',
        displayName: 'مسؤول المنصة',
      },
      adminApprovedBy: {
        id: ADMIN_ID,
        email: 'admin@mo3afer.com',
        displayName: 'مسؤول المنصة',
      },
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

    expect(
      adminCourseDetailResponseSchema.parse({ course: detail }).course.id,
    ).toBe(COURSE_ID);
  });

  it('validates public Course and Lecture payloads and enforces pricing invariants', () => {
    const publicDetail = {
      packages: [],
      course: {
        id: COURSE_ID,
        title: 'الفيزياء الحديثة',
        description: null,
        academicYear: '2026/2027',
        publishedAt: '2026-12-15T11:00:00.000Z',
        subjectOffering: sampleOffering,
        teacher: {
          id: TEACHER_ID,
          displayName: 'أستاذ عمر',
          hasPublicProfile: true,
          avatarUrl: null,
        },
      },
      sections: [
        {
          id: SECTION_ID,
          title: 'الوحدة الأولى',
          sortOrder: 1,
          lectures: [samplePublicLecture],
        },
      ],
    };

    expect(publicCourseDetailResponseSchema.parse(publicDetail)).toEqual(
      publicDetail,
    );

    expect(
      publicCourseLectureDetailResponseSchema.parse({
        courseId: COURSE_ID,
        section: { id: SECTION_ID, title: 'الوحدة الأولى', sortOrder: 1 },
        lecture: samplePublicLecture,
      }).lecture.id,
    ).toBe(LECTURE_ID);

    expect(
      publicCourseLectureDetailResponseSchema.safeParse({
        courseId: COURSE_ID,
        section: { id: SECTION_ID, title: 'الوحدة الأولى', sortOrder: 1 },
        lecture: { ...samplePublicLecture, isFree: false, pricePiasters: null },
      }).success,
    ).toBe(false);
  });
});
