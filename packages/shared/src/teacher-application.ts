import { z } from 'zod';
import {
  catalogEntityIdSchema,
  gradeSummarySchema,
  subjectItemSchema,
} from './catalog.js';
import { egyptianPhoneArSchema } from './phone.js';

export const TEACHER_APPLICATION_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'APPROVED',
  'REJECTED',
] as const;

export const teacherApplicationStatusSchema = z.enum(
  TEACHER_APPLICATION_STATUSES,
);
export type TeacherApplicationStatus = z.infer<
  typeof teacherApplicationStatusSchema
>;

export const TEACHER_APPLICATION_ERROR_CODES = {
  APPLICATION_NOT_FOUND: 'APPLICATION_NOT_FOUND',
  APPLICATION_NOT_EDITABLE: 'APPLICATION_NOT_EDITABLE',
  APPLICATION_NOT_SUBMITTED: 'APPLICATION_NOT_SUBMITTED',
  APPLICATION_NOT_REJECTED: 'APPLICATION_NOT_REJECTED',
  APPLICATION_INCOMPLETE: 'APPLICATION_INCOMPLETE',
  INVALID_CATALOG_SELECTION: 'INVALID_CATALOG_SELECTION',
  TEACHER_APPROVAL_REQUIRED: 'TEACHER_APPROVAL_REQUIRED',
  UNSUPPORTED_DOCUMENT_TYPE: 'UNSUPPORTED_DOCUMENT_TYPE',
  DOCUMENT_TOO_LARGE: 'DOCUMENT_TOO_LARGE',
  INVALID_DOCUMENT: 'INVALID_DOCUMENT',
  DOCUMENT_NOT_FOUND: 'DOCUMENT_NOT_FOUND',
  EVIDENCE_STORAGE_UNAVAILABLE: 'EVIDENCE_STORAGE_UNAVAILABLE',
} as const;

export const ADMIN_TEACHER_APPLICATION_FILTER_STATUSES = [
  'SUBMITTED',
  'APPROVED',
  'REJECTED',
] as const;

export const adminTeacherApplicationFilterStatusSchema = z.enum(
  ADMIN_TEACHER_APPLICATION_FILTER_STATUSES,
);
export type AdminTeacherApplicationFilterStatus = z.infer<
  typeof adminTeacherApplicationFilterStatusSchema
>;

export type TeacherApplicationErrorCode =
  (typeof TEACHER_APPLICATION_ERROR_CODES)[keyof typeof TEACHER_APPLICATION_ERROR_CODES];

export const NATIONAL_ID_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export const nationalIdMimeTypeSchema = z.enum(NATIONAL_ID_ALLOWED_MIME_TYPES);
export type NationalIdMimeType = z.infer<typeof nationalIdMimeTypeSchema>;

export const MAX_NATIONAL_ID_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_TEACHER_EXPERIENCE_YEARS = 60;
export const MAX_TEACHER_APPLICATION_SELECTIONS = 50;

export const TEACHER_EXPERIENCE_YEARS_ERROR_AR =
  'يرجى إدخال عدد سنوات خبرة صحيح بين 0 و60 عاماً.';
export const SAMPLE_VIDEO_URL_ERROR_AR =
  'يرجى إدخال رابط HTTPS صحيح لفيديو الشرح التجريبي (مثل يوتيوب أو فيميو أو جوجل درايف).';

export const teacherExperienceYearsSchema = z
  .number({ error: TEACHER_EXPERIENCE_YEARS_ERROR_AR })
  .int({ error: TEACHER_EXPERIENCE_YEARS_ERROR_AR })
  .min(0, { error: TEACHER_EXPERIENCE_YEARS_ERROR_AR })
  .max(MAX_TEACHER_EXPERIENCE_YEARS, {
    error: TEACHER_EXPERIENCE_YEARS_ERROR_AR,
  });

export const sampleTeachingVideoUrlSchema = z
  .string({ error: SAMPLE_VIDEO_URL_ERROR_AR })
  .transform((value) => value.trim())
  .refine(
    (value) => {
      if (value.length === 0 || value.length > 2048) {
        return false;
      }
      try {
        const parsed = new URL(value);
        return (
          parsed.protocol === 'https:' &&
          parsed.hostname.includes('.') &&
          !parsed.username &&
          !parsed.password
        );
      } catch {
        return false;
      }
    },
    { message: SAMPLE_VIDEO_URL_ERROR_AR },
  );

export const teacherApplicationSelectionInputSchema = z.object({
  subjectId: catalogEntityIdSchema,
  gradeId: catalogEntityIdSchema,
});
export type TeacherApplicationSelectionInput = z.infer<
  typeof teacherApplicationSelectionInputSchema
>;

function nullableTrimmedStringSchema<T extends z.ZodType<string>>(
  innerSchema: T,
) {
  return z
    .union([z.string(), z.null()])
    .transform((value, ctx): string | null => {
      if (value === null || value.trim().length === 0) {
        return null;
      }
      const result = innerSchema.safeParse(value);
      if (!result.success) {
        for (const issue of result.error.issues) {
          ctx.addIssue({
            code: 'custom',
            message: issue.message,
          });
        }
        return z.NEVER;
      }
      return result.data;
    });
}

export const saveTeacherApplicationDraftInputSchema = z.object({
  phone: nullableTrimmedStringSchema(egyptianPhoneArSchema).optional(),
  yearsOfExperience: teacherExperienceYearsSchema.nullable().optional(),
  sampleVideoUrl: nullableTrimmedStringSchema(
    sampleTeachingVideoUrlSchema,
  ).optional(),
  requestedSelections: z
    .array(teacherApplicationSelectionInputSchema, {
      error: 'يرجى تحديد المواد والصفوف المطلوبة بصيغة صحيحة.',
    })
    .max(MAX_TEACHER_APPLICATION_SELECTIONS, {
      error: `الحد الأقصى للاختيارات في الطلب الواحد هو ${MAX_TEACHER_APPLICATION_SELECTIONS} مادة وصفاً.`,
    })
    .optional(),
});
export type SaveTeacherApplicationDraftInput = z.infer<
  typeof saveTeacherApplicationDraftInputSchema
>;

export const nationalIdDocumentSummarySchema = z.object({
  fileName: z.string(),
  mimeType: nationalIdMimeTypeSchema,
  sizeBytes: z.number().int().positive(),
  uploadedAt: z.string(),
});
export type NationalIdDocumentSummary = z.infer<
  typeof nationalIdDocumentSummarySchema
>;

export const teacherApplicationSelectionItemSchema = z.object({
  subjectId: z.uuid(),
  gradeId: z.uuid(),
  subject: subjectItemSchema,
  grade: gradeSummarySchema,
  isCatalogValid: z.boolean(),
});
export type TeacherApplicationSelectionItem = z.infer<
  typeof teacherApplicationSelectionItemSchema
>;

export const teacherApplicationSchema = z.object({
  id: z.uuid(),
  status: teacherApplicationStatusSchema,
  phone: z.string().nullable(),
  yearsOfExperience: z
    .number()
    .int()
    .min(0)
    .max(MAX_TEACHER_EXPERIENCE_YEARS)
    .nullable(),
  sampleVideoUrl: z.string().nullable(),
  nationalIdDocument: nationalIdDocumentSummarySchema.nullable(),
  requestedSelections: z.array(teacherApplicationSelectionItemSchema),
  submittedAt: z.string().nullable(),
  phoneVerified: z.boolean(),
  phoneVerifiedAt: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type TeacherApplication = z.infer<typeof teacherApplicationSchema>;

export const myTeacherApplicationResponseSchema = z.object({
  application: teacherApplicationSchema.nullable(),
});
export type MyTeacherApplicationResponse = z.infer<
  typeof myTeacherApplicationResponseSchema
>;

export const teacherApplicationResponseSchema = z.object({
  application: teacherApplicationSchema,
});
export type TeacherApplicationResponse = z.infer<
  typeof teacherApplicationResponseSchema
>;

export const MAX_REJECTION_REASON_LENGTH = 1000;

export const PHONE_VERIFICATION_REQUIRED_ERROR_AR =
  'يجب تأكيد التحقق اليدوي من رقم هاتف المعلم قبل الموافقة على الطلب.';
export const APPROVAL_PERMISSIONS_REQUIRED_ERROR_AR =
  'يرجى تحديد صلاحية تدريس واحدة على الأقل قبل الموافقة على الطلب.';
export const REJECTION_REASON_REQUIRED_ERROR_AR =
  'يرجى كتابة سبب واضح للرفض لمساعدة المعلم على تعديل طلبه.';
export const REJECTION_REASON_MAX_LENGTH_ERROR_AR = `يجب ألا يتجاوز سبب الرفض ${MAX_REJECTION_REASON_LENGTH} حرف.`;

export const teachingPermissionItemSchema = z.object({
  id: z.uuid(),
  subjectId: z.uuid(),
  gradeId: z.uuid(),
  subject: subjectItemSchema,
  grade: gradeSummarySchema,
  grantedAt: z.string(),
});
export type TeachingPermissionItem = z.infer<
  typeof teachingPermissionItemSchema
>;

export const approveTeacherApplicationInputSchema = z.object({
  phoneVerified: z.literal(true, {
    error: PHONE_VERIFICATION_REQUIRED_ERROR_AR,
  }),
  permissions: z
    .array(teacherApplicationSelectionInputSchema, {
      error: APPROVAL_PERMISSIONS_REQUIRED_ERROR_AR,
    })
    .min(1, { error: APPROVAL_PERMISSIONS_REQUIRED_ERROR_AR })
    .max(MAX_TEACHER_APPLICATION_SELECTIONS, {
      error: `الحد الأقصى لصلاحيات التدريس الممنوحة في الموافقة الواحدة هو ${MAX_TEACHER_APPLICATION_SELECTIONS} مادة وصفاً.`,
    }),
});
export type ApproveTeacherApplicationInput = z.infer<
  typeof approveTeacherApplicationInputSchema
>;

export const rejectTeacherApplicationInputSchema = z.object({
  reason: z
    .string({ error: REJECTION_REASON_REQUIRED_ERROR_AR })
    .transform((value) => value.trim())
    .refine((value) => value.length >= 1, {
      message: REJECTION_REASON_REQUIRED_ERROR_AR,
    })
    .refine((value) => value.length <= MAX_REJECTION_REASON_LENGTH, {
      message: REJECTION_REASON_MAX_LENGTH_ERROR_AR,
    }),
});
export type RejectTeacherApplicationInput = z.infer<
  typeof rejectTeacherApplicationInputSchema
>;

export const listAdminTeacherApplicationsQuerySchema = z.object({
  status: adminTeacherApplicationFilterStatusSchema.optional(),
});
export type ListAdminTeacherApplicationsQuery = z.infer<
  typeof listAdminTeacherApplicationsQuerySchema
>;

export const adminTeacherApplicationApplicantSchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
});
export type AdminTeacherApplicationApplicant = z.infer<
  typeof adminTeacherApplicationApplicantSchema
>;

export const adminTeacherApplicationReviewerSchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  displayName: z.string().nullable(),
});
export type AdminTeacherApplicationReviewer = z.infer<
  typeof adminTeacherApplicationReviewerSchema
>;

export const adminTeacherApplicationSummarySchema = z.object({
  id: z.uuid(),
  status: adminTeacherApplicationFilterStatusSchema,
  applicant: adminTeacherApplicationApplicantSchema,
  phone: z.string().nullable(),
  phoneVerified: z.boolean(),
  yearsOfExperience: z
    .number()
    .int()
    .min(0)
    .max(MAX_TEACHER_EXPERIENCE_YEARS)
    .nullable(),
  requestedSelectionsCount: z.number().int().nonnegative(),
  grantedPermissionsCount: z.number().int().nonnegative(),
  hasNationalIdDocument: z.boolean(),
  submittedAt: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type AdminTeacherApplicationSummary = z.infer<
  typeof adminTeacherApplicationSummarySchema
>;

export const adminTeacherApplicationCountsSchema = z.object({
  submitted: z.number().int().nonnegative(),
  approved: z.number().int().nonnegative(),
  rejected: z.number().int().nonnegative(),
});
export type AdminTeacherApplicationCounts = z.infer<
  typeof adminTeacherApplicationCountsSchema
>;

export const adminTeacherApplicationListResponseSchema = z.object({
  applications: z.array(adminTeacherApplicationSummarySchema),
  counts: adminTeacherApplicationCountsSchema,
});
export type AdminTeacherApplicationListResponse = z.infer<
  typeof adminTeacherApplicationListResponseSchema
>;

export const adminTeacherApplicationDetailSchema =
  teacherApplicationSchema.extend({
    applicant: adminTeacherApplicationApplicantSchema,
    reviewedBy: adminTeacherApplicationReviewerSchema.nullable(),
    grantedPermissions: z.array(teachingPermissionItemSchema),
  });
export type AdminTeacherApplicationDetail = z.infer<
  typeof adminTeacherApplicationDetailSchema
>;

export const adminTeacherApplicationDetailResponseSchema = z.object({
  application: adminTeacherApplicationDetailSchema,
});
export type AdminTeacherApplicationDetailResponse = z.infer<
  typeof adminTeacherApplicationDetailResponseSchema
>;

export const TEACHER_APPLICATION_REQUIRED_FIELDS = [
  'phone',
  'yearsOfExperience',
  'sampleVideoUrl',
  'nationalIdDocument',
  'requestedSelections',
] as const;

export type TeacherApplicationRequiredField =
  (typeof TEACHER_APPLICATION_REQUIRED_FIELDS)[number];

/**
 * Returns the ordered list of incomplete required fields for a Teacher Application draft.
 */
export function getTeacherApplicationMissingFields(draft: {
  readonly phone: string | null;
  readonly yearsOfExperience: number | null;
  readonly sampleVideoUrl: string | null;
  readonly hasNationalIdDocument: boolean;
  readonly requestedSelections: ReadonlyArray<unknown>;
}): TeacherApplicationRequiredField[] {
  const missing: TeacherApplicationRequiredField[] = [];
  if (draft.phone === null) {
    missing.push('phone');
  }
  if (draft.yearsOfExperience === null) {
    missing.push('yearsOfExperience');
  }
  if (draft.sampleVideoUrl === null) {
    missing.push('sampleVideoUrl');
  }
  if (!draft.hasNationalIdDocument) {
    missing.push('nationalIdDocument');
  }
  if (draft.requestedSelections.length === 0) {
    missing.push('requestedSelections');
  }
  return missing;
}
