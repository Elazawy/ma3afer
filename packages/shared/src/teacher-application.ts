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
  APPLICATION_INCOMPLETE: 'APPLICATION_INCOMPLETE',
  INVALID_CATALOG_SELECTION: 'INVALID_CATALOG_SELECTION',
  UNSUPPORTED_DOCUMENT_TYPE: 'UNSUPPORTED_DOCUMENT_TYPE',
  DOCUMENT_TOO_LARGE: 'DOCUMENT_TOO_LARGE',
  INVALID_DOCUMENT: 'INVALID_DOCUMENT',
  DOCUMENT_NOT_FOUND: 'DOCUMENT_NOT_FOUND',
  EVIDENCE_STORAGE_UNAVAILABLE: 'EVIDENCE_STORAGE_UNAVAILABLE',
} as const;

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
  readonly nationalIdDocument: unknown;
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
  if (draft.nationalIdDocument === null) {
    missing.push('nationalIdDocument');
  }
  if (draft.requestedSelections.length === 0) {
    missing.push('requestedSelections');
  }
  return missing;
}
