import { z } from 'zod';
import { userRoleSchema } from './auth.js';
import {
  coursePackageSchema,
  courseSectionSchema,
  lecturePricePiastersSchema,
  validateLecturePricingConsistency,
} from './course-outline.js';
import { permittedSubjectOfferingItemSchema } from './courses.js';
import { lectureItemTypeSchema } from './lecture-item-common.js';

export const COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD = 3;
export const MAX_COURSE_MODERATION_REASON_LENGTH = 1000;

export const ADMIN_COURSE_FILTER_STATUSES = [
  'IN_REVIEW',
  'PUBLISHED',
  'REJECTED',
  'UNPUBLISHED',
] as const;
export const adminCourseFilterStatusSchema = z.enum(
  ADMIN_COURSE_FILTER_STATUSES,
);
export type AdminCourseFilterStatus = z.infer<
  typeof adminCourseFilterStatusSchema
>;

export const COURSE_REJECTION_REASON_REQUIRED_ERROR_AR =
  'يرجى كتابة سبب واضح للرفض لمساعدة المعلم على تعديل الكورس وإعادة إرساله.';
export const COURSE_MODERATION_REASON_MAX_LENGTH_ERROR_AR = `يجب ألا يتجاوز السبب ${MAX_COURSE_MODERATION_REASON_LENGTH} حرف.`;

const optionalModerationReasonSchema = z
  .union(
    [
      z.string({ error: COURSE_MODERATION_REASON_MAX_LENGTH_ERROR_AR }),
      z.null(),
    ],
    { error: COURSE_MODERATION_REASON_MAX_LENGTH_ERROR_AR },
  )
  .transform((value, ctx): string | null => {
    if (value === null) {
      return null;
    }
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return null;
    }
    if (trimmed.length > MAX_COURSE_MODERATION_REASON_LENGTH) {
      ctx.addIssue({
        code: 'custom',
        message: COURSE_MODERATION_REASON_MAX_LENGTH_ERROR_AR,
      });
      return z.NEVER;
    }
    return trimmed;
  });

export const listAdminCoursesQuerySchema = z.object({
  status: adminCourseFilterStatusSchema.optional(),
});
export type ListAdminCoursesQuery = z.infer<typeof listAdminCoursesQuerySchema>;

export const rejectCourseInputSchema = z.object({
  reason: z
    .string({ error: COURSE_REJECTION_REASON_REQUIRED_ERROR_AR })
    .transform((value) => value.trim())
    .refine((value) => value.length >= 1, {
      message: COURSE_REJECTION_REASON_REQUIRED_ERROR_AR,
    })
    .refine((value) => value.length <= MAX_COURSE_MODERATION_REASON_LENGTH, {
      message: COURSE_MODERATION_REASON_MAX_LENGTH_ERROR_AR,
    }),
});
export type RejectCourseInput = z.infer<typeof rejectCourseInputSchema>;

export const adminUnpublishReasonInputSchema = z.object({
  reason: optionalModerationReasonSchema.optional(),
});
export type AdminUnpublishReasonInput = z.infer<
  typeof adminUnpublishReasonInputSchema
>;

export const adminCourseTeacherSchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
});
export type AdminCourseTeacher = z.infer<typeof adminCourseTeacherSchema>;

export const adminCourseActorSchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  displayName: z.string().nullable(),
});
export type AdminCourseActor = z.infer<typeof adminCourseActorSchema>;

export const adminCourseCountsSchema = z.object({
  inReview: z.int().min(0),
  published: z.int().min(0),
  rejected: z.int().min(0),
  unpublished: z.int().min(0),
});
export type AdminCourseCounts = z.infer<typeof adminCourseCountsSchema>;

export const adminCourseSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  academicYear: z.string(),
  status: adminCourseFilterStatusSchema,
  subjectOfferingId: z.uuid(),
  subjectOffering: permittedSubjectOfferingItemSchema,
  teacher: adminCourseTeacherSchema,
  teacherApprovedCoursesCount: z.int().min(0),
  sectionsCount: z.int().min(0),
  lecturesCount: z.int().min(0),
  unpublishedLecturesCount: z.int().min(0),
  submittedAt: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  adminApprovedAt: z.string().nullable(),
  publishedAt: z.string().nullable(),
  unpublishedAt: z.string().nullable(),
  unpublishedByRole: userRoleSchema.nullable(),
  unpublishReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type AdminCourseSummary = z.infer<typeof adminCourseSummarySchema>;

export const adminCourseDetailSchema = adminCourseSummarySchema.extend({
  reviewedBy: adminCourseActorSchema.nullable(),
  adminApprovedBy: adminCourseActorSchema.nullable(),
  unpublishedBy: adminCourseActorSchema.nullable(),
  sections: z.array(courseSectionSchema),
});
export type AdminCourseDetail = z.infer<typeof adminCourseDetailSchema>;

export const adminCourseListResponseSchema = z.object({
  courses: z.array(adminCourseSummarySchema),
  counts: adminCourseCountsSchema,
});
export type AdminCourseListResponse = z.infer<
  typeof adminCourseListResponseSchema
>;

export const adminCourseDetailResponseSchema = z.object({
  course: adminCourseDetailSchema,
});
export type AdminCourseDetailResponse = z.infer<
  typeof adminCourseDetailResponseSchema
>;

export const publicCourseTeacherSchema = z.object({
  hasPublicProfile: z.boolean(),
  id: z.uuid(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
});
export type PublicCourseTeacher = z.infer<typeof publicCourseTeacherSchema>;

export const publicCourseLectureVideoSummarySchema = z.object({
  durationSeconds: z.int().min(0).nullable(),
  isReady: z.boolean(),
});
export type PublicCourseLectureVideoSummary = z.infer<
  typeof publicCourseLectureVideoSummarySchema
>;

export const publicCourseLectureAttachmentSummarySchema = z.object({
  isReady: z.boolean(),
});
export type PublicCourseLectureAttachmentSummary = z.infer<
  typeof publicCourseLectureAttachmentSummarySchema
>;

export const publicCourseLectureQuizSummarySchema = z.object({
  questionCount: z.int().min(0),
  timeLimitMinutes: z.int().min(1).nullable(),
});
export type PublicCourseLectureQuizSummary = z.infer<
  typeof publicCourseLectureQuizSummarySchema
>;

export const publicCourseLectureItemSchema = z.object({
  id: z.uuid(),
  type: lectureItemTypeSchema,
  title: z.string(),
  sortOrder: z.int().min(1),
  video: publicCourseLectureVideoSummarySchema.nullable(),
  attachment: publicCourseLectureAttachmentSummarySchema.nullable(),
  quiz: publicCourseLectureQuizSummarySchema.nullable(),
});
export type PublicCourseLectureItem = z.infer<
  typeof publicCourseLectureItemSchema
>;

export const publicCourseLectureSchema = z
  .object({
    id: z.uuid(),
    sectionId: z.uuid(),
    title: z.string(),
    isFree: z.boolean(),
    pricePiasters: lecturePricePiastersSchema.nullable(),
    accessEndOffsetDays: z.int().optional(),
    sortOrder: z.int().min(1),
    items: z.array(publicCourseLectureItemSchema),
  })
  .superRefine((value, ctx) =>
    validateLecturePricingConsistency(value, ctx, true),
  );
export type PublicCourseLecture = z.infer<typeof publicCourseLectureSchema>;

export const publicCourseSectionSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  sortOrder: z.int().min(1),
  lectures: z.array(publicCourseLectureSchema),
});
export type PublicCourseSection = z.infer<typeof publicCourseSectionSchema>;

export const publicCourseSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  academicYear: z.string(),
  publishedAt: z.string().nullable(),
  subjectOffering: permittedSubjectOfferingItemSchema,
  teacher: publicCourseTeacherSchema,
});
export type PublicCourse = z.infer<typeof publicCourseSchema>;

export const publicCourseDetailResponseSchema = z.object({
  course: publicCourseSchema,
  sections: z.array(publicCourseSectionSchema),
  packages: z.array(coursePackageSchema),
});
export type PublicCourseDetailResponse = z.infer<
  typeof publicCourseDetailResponseSchema
>;

export const publicCourseSectionSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  sortOrder: z.int().min(1),
});
export type PublicCourseSectionSummary = z.infer<
  typeof publicCourseSectionSummarySchema
>;

export const publicCourseLectureDetailResponseSchema = z.object({
  courseId: z.uuid(),
  section: publicCourseSectionSummarySchema,
  lecture: publicCourseLectureSchema,
});
export type PublicCourseLectureDetailResponse = z.infer<
  typeof publicCourseLectureDetailResponseSchema
>;
