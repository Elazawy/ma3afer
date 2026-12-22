import { accessExpiryBoundsSchema } from './access-expiry.js';
import { viewLimitBoundsSchema, viewLimitSchema } from './view-limits.js';
import { z } from 'zod';
import { catalogEntityIdSchema } from './catalog.js';
import { bunnyStorageDirectUploadAuthorizationSchema } from './lecture-attachments.js';
import { lectureQuizDetailSchema } from './lecture-quizzes.js';
import {
  bunnyDirectUploadAuthorizationSchema,
  courseLectureItemSchema,
} from './lecture-videos.js';
import { PIASTERS_PER_EGP } from './money.js';
import {
  createNormalizedTitleSchema,
  hasUniqueIds,
  normalizeNumericInput,
} from './validation-helpers.js';

export const PLATFORM_SETTING_DEFAULT_ID = 'default';
export const DEFAULT_MIN_LECTURE_PRICE_PIASTERS = 1000;
export const MAX_LECTURE_PRICE_PIASTERS = 2_147_483_647;

export const contentLimitsSchema = viewLimitBoundsSchema.safeExtend({
  ...accessExpiryBoundsSchema.shape,
  minPricePiasters: z.int32().positive(),
});
export type ContentLimits = z.infer<typeof contentLimitsSchema>;

export function teacherEditorLimits({
  minPricePiasters,
  minViewLimit,
  maxViewLimit,
  maxEarlyExpiryDays,
  maxLateExpiryDays,
}: ContentLimits) {
  return {
    minLecturePricePiasters: minPricePiasters,
    viewLimitBounds: { minViewLimit, maxViewLimit },
    accessExpiryBounds: { maxEarlyExpiryDays, maxLateExpiryDays },
  };
}

export const MIN_SECTION_TITLE_LENGTH = 2;
export const MAX_SECTION_TITLE_LENGTH = 160;
export const MIN_LECTURE_TITLE_LENGTH = 2;
export const MAX_LECTURE_TITLE_LENGTH = 160;

export const COURSE_OUTLINE_ERROR_CODES = {
  SECTION_NOT_FOUND: 'SECTION_NOT_FOUND',
  LECTURE_NOT_FOUND: 'LECTURE_NOT_FOUND',
  INVALID_REORDER_IDS: 'INVALID_REORDER_IDS',
  LECTURE_PRICE_BELOW_MINIMUM: 'LECTURE_PRICE_BELOW_MINIMUM',
  INVALID_LECTURE_PRICING: 'INVALID_LECTURE_PRICING',
} as const;

export type CourseOutlineErrorCode =
  (typeof COURSE_OUTLINE_ERROR_CODES)[keyof typeof COURSE_OUTLINE_ERROR_CODES];

export const SECTION_TITLE_ERROR_AR = `يرجى إدخال عنوان الوحدة (من ${MIN_SECTION_TITLE_LENGTH} إلى ${MAX_SECTION_TITLE_LENGTH} حرفاً).`;
export const LECTURE_TITLE_ERROR_AR = `يرجى إدخال عنوان المحاضرة (من ${MIN_LECTURE_TITLE_LENGTH} إلى ${MAX_LECTURE_TITLE_LENGTH} حرفاً).`;
export const LECTURE_FREE_FLAG_ERROR_AR =
  'يرجى تحديد ما إذا كانت المحاضرة معاينة مجانية أم مدفوعة.';
export const LECTURE_PRICE_INTEGER_ERROR_AR =
  'يجب أن يكون سعر المحاضرة عدداً صحيحاً بالقروش.';
export const LECTURE_PRICE_POSITIVE_ERROR_AR =
  'سعر المحاضرة المدفوعة يجب أن يكون أكبر من صفر.';
export const LECTURE_PRICE_MAX_ERROR_AR =
  'سعر المحاضرة المدفوعة يتجاوز الحد الأقصى المسموح به.';
export const PAID_LECTURE_PRICE_REQUIRED_ERROR_AR =
  'يرجى إدخال سعر المحاضرة المدفوعة، أو تفعيل خيار المعاينة المجانية.';
export const FREE_PREVIEW_PRICE_FORBIDDEN_ERROR_AR =
  'المعاينة المجانية لا تقبل سعراً؛ أزل السعر أو حوّل المحاضرة إلى مدفوعة.';

const EMPTY_OUTLINE_UPDATE_ERROR_AR = 'يجب تحديد حقل واحد على الأقل للتحديث.';
const REORDER_IDS_NON_EMPTY_ERROR_AR = 'يجب إرسال قائمة مرتبة صالحة.';
const REORDER_IDS_UNIQUE_ERROR_AR = 'قائمة الترتيب يجب ألا تحتوي على تكرار.';

function createReorderIdsSchema(idSchema: typeof catalogEntityIdSchema) {
  return z
    .array(idSchema, { error: REORDER_IDS_NON_EMPTY_ERROR_AR })
    .min(1, { error: REORDER_IDS_NON_EMPTY_ERROR_AR })
    .refine(hasUniqueIds, { message: REORDER_IDS_UNIQUE_ERROR_AR });
}

export function validateLecturePricingConsistency(
  value: { isFree?: boolean; pricePiasters?: number | null },
  ctx: z.RefinementCtx,
  requirePriceWhenPaid: boolean,
): void {
  if (
    value.isFree === true &&
    value.pricePiasters !== undefined &&
    value.pricePiasters !== null
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['pricePiasters'],
      message: FREE_PREVIEW_PRICE_FORBIDDEN_ERROR_AR,
    });
    return;
  }

  if (value.isFree === false) {
    const missing = requirePriceWhenPaid
      ? value.pricePiasters === undefined || value.pricePiasters === null
      : value.pricePiasters === null;
    if (missing) {
      ctx.addIssue({
        code: 'custom',
        path: ['pricePiasters'],
        message: PAID_LECTURE_PRICE_REQUIRED_ERROR_AR,
      });
    }
  }
}

/**
 * Formats integer piasters to an EGP display string (`1000` -> `"10"`, `1050` -> `"10.50"`).
 */
export function formatPiastersToEgpString(piasters: number): string {
  if (!Number.isSafeInteger(piasters) || piasters < 0) {
    throw new Error(
      `Piasters must be a non-negative safe integer, received: ${piasters}`,
    );
  }
  const egp = Math.floor(piasters / PIASTERS_PER_EGP);
  const rem = piasters % PIASTERS_PER_EGP;
  return rem === 0 ? String(egp) : `${egp}.${String(rem).padStart(2, '0')}`;
}

/**
 * Formats the localized minimum Lecture price validation error in both EGP and integer piasters.
 */
export function formatMinLecturePriceErrorAr(minPricePiasters: number): string {
  return `الحد الأدنى لسعر المحاضرة المدفوعة هو ${formatPiastersToEgpString(minPricePiasters)} ج.م (${minPricePiasters} قرش).`;
}

export type ParseEgpInputResult =
  | { ok: true; piasters: number }
  | {
      ok: false;
      reason:
        | 'empty'
        | 'invalid_format'
        | 'not_positive'
        | 'sub_piaster'
        | 'overflow';
    };

/**
 * Parses a user-entered EGP price string (ASCII or Arabic-Indic digits) into exact integer piasters.
 */
export function parseEgpInputToPiasters(raw: string): ParseEgpInputResult {
  const normalized = normalizeNumericInput(raw);
  if (normalized.length === 0) {
    return { ok: false, reason: 'empty' };
  }

  if (/^-\d+(?:\.\d+)?$/.test(normalized)) {
    return { ok: false, reason: 'not_positive' };
  }

  const match = /^(\d+)(?:\.(\d+))?$/.exec(normalized);
  if (!match) {
    return { ok: false, reason: 'invalid_format' };
  }

  const egpPart = match[1] ?? '0';
  const fracPart = match[2] ?? '';
  if (fracPart.length > 2) {
    return { ok: false, reason: 'sub_piaster' };
  }

  const trimmedEgp = egpPart.replace(/^0+/, '') || '0';
  if (trimmedEgp.length > 9) {
    return { ok: false, reason: 'overflow' };
  }

  const egpInt = Number(trimmedEgp);
  const fracInt = Number(fracPart.padEnd(2, '0'));
  const piasters = egpInt * PIASTERS_PER_EGP + fracInt;

  if (piasters <= 0) {
    return { ok: false, reason: 'not_positive' };
  }
  if (
    !Number.isSafeInteger(piasters) ||
    piasters > MAX_LECTURE_PRICE_PIASTERS
  ) {
    return { ok: false, reason: 'overflow' };
  }

  return { ok: true, piasters };
}

export const sectionIdSchema = catalogEntityIdSchema;
export const lectureIdSchema = catalogEntityIdSchema;

export const sectionTitleSchema = createNormalizedTitleSchema(
  MIN_SECTION_TITLE_LENGTH,
  MAX_SECTION_TITLE_LENGTH,
  SECTION_TITLE_ERROR_AR,
);

export const lectureTitleSchema = createNormalizedTitleSchema(
  MIN_LECTURE_TITLE_LENGTH,
  MAX_LECTURE_TITLE_LENGTH,
  LECTURE_TITLE_ERROR_AR,
);

export const lecturePricePiastersSchema = z
  .int({ error: LECTURE_PRICE_INTEGER_ERROR_AR })
  .min(1, { error: LECTURE_PRICE_POSITIVE_ERROR_AR })
  .max(MAX_LECTURE_PRICE_PIASTERS, { error: LECTURE_PRICE_MAX_ERROR_AR });

export const MAX_PACKAGE_NAME_LENGTH = 160;
export const saveCoursePackageInputSchema = z.object({
  name: createNormalizedTitleSchema(
    1,
    MAX_PACKAGE_NAME_LENGTH,
    'أدخل اسم الباقة في حدود ١٦٠ حرفًا.',
  ),
  pricePiasters: z
    .int({ error: 'أدخل سعر الباقة بالقروش دون كسور.' })
    .min(1, { error: 'يجب أن يكون سعر الباقة أكبر من صفر.' })
    .max(MAX_LECTURE_PRICE_PIASTERS, {
      error: 'سعر الباقة أكبر من المسموح به.',
    }),
  lectureIds: z
    .array(lectureIdSchema.toLowerCase(), { error: 'اختر محاضرات الباقة.' })
    .min(1, { error: 'اختر محاضرة واحدة على الأقل.' })
    .refine(hasUniqueIds, { message: 'لا يمكن تكرار المحاضرة في الباقة.' }),
});
export type SaveCoursePackageInput = z.infer<
  typeof saveCoursePackageInputSchema
>;
export const coursePackageSchema = saveCoursePackageInputSchema.extend({
  viewLimit: viewLimitSchema.optional(),
  accessEndOffsetDays: z.int().optional(),
  id: z.uuid(),
});
export type CoursePackage = z.infer<typeof coursePackageSchema>;

export const courseLectureSchema = z
  .object({
    quizGateItemId: z.uuid().optional(),
    viewLimit: viewLimitSchema.optional(),
    accessEndOffsetDays: z.int().optional(),
    id: z.uuid(),
    sectionId: z.uuid(),
    title: z.string(),
    isFree: z.boolean(),
    pricePiasters: lecturePricePiastersSchema.nullable(),
    sortOrder: z.int().min(1),
    isPublished: z.boolean(),
    unpublishedAt: z.string().nullable(),
    unpublishReason: z.string().nullable(),
    items: z.array(courseLectureItemSchema),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .superRefine((value, ctx) =>
    validateLecturePricingConsistency(value, ctx, true),
  );
export type CourseLecture = z.infer<typeof courseLectureSchema>;

export const courseSectionSchema = z.object({
  id: z.uuid(),
  courseId: z.uuid(),
  title: z.string(),
  sortOrder: z.int().min(1),
  lectures: z.array(courseLectureSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CourseSection = z.infer<typeof courseSectionSchema>;

export const createCourseSectionInputSchema = z.object({
  title: sectionTitleSchema,
});
export type CreateCourseSectionInput = z.infer<
  typeof createCourseSectionInputSchema
>;

export const updateCourseSectionInputSchema = z
  .object({
    title: sectionTitleSchema.optional(),
  })
  .refine(
    (value) => Object.values(value).some((field) => field !== undefined),
    {
      message: EMPTY_OUTLINE_UPDATE_ERROR_AR,
    },
  );
export type UpdateCourseSectionInput = z.infer<
  typeof updateCourseSectionInputSchema
>;

export const reorderCourseSectionsInputSchema = z.object({
  sectionIds: createReorderIdsSchema(sectionIdSchema),
});
export type ReorderCourseSectionsInput = z.infer<
  typeof reorderCourseSectionsInputSchema
>;

export const createSectionLectureInputSchema = z
  .object({
    title: lectureTitleSchema,
    isFree: z.boolean({ error: LECTURE_FREE_FLAG_ERROR_AR }),
    pricePiasters: lecturePricePiastersSchema.nullable().optional(),
  })
  .superRefine((value, ctx) =>
    validateLecturePricingConsistency(value, ctx, true),
  );
export type CreateSectionLectureInput = z.infer<
  typeof createSectionLectureInputSchema
>;

export const updateSectionLectureInputSchema = z
  .object({
    quizGateItemId: z.uuid().nullable().optional(),
    title: lectureTitleSchema.optional(),
    isFree: z.boolean({ error: LECTURE_FREE_FLAG_ERROR_AR }).optional(),
    pricePiasters: lecturePricePiastersSchema.nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (
      value.quizGateItemId === undefined &&
      value.title === undefined &&
      value.isFree === undefined &&
      value.pricePiasters === undefined
    ) {
      ctx.addIssue({
        code: 'custom',
        message: EMPTY_OUTLINE_UPDATE_ERROR_AR,
      });
      return;
    }

    validateLecturePricingConsistency(value, ctx, false);
  });
export type UpdateSectionLectureInput = z.infer<
  typeof updateSectionLectureInputSchema
>;

export const reorderSectionLecturesInputSchema = z.object({
  lectureIds: createReorderIdsSchema(lectureIdSchema),
});
export type ReorderSectionLecturesInput = z.infer<
  typeof reorderSectionLecturesInputSchema
>;

export const courseSectionMutationResponseSchema = z.object({
  section: courseSectionSchema,
  sections: z.array(courseSectionSchema),
});
export type CourseSectionMutationResponse = z.infer<
  typeof courseSectionMutationResponseSchema
>;

export const courseLectureMutationResponseSchema = z.object({
  lecture: courseLectureSchema,
  sections: z.array(courseSectionSchema),
});
export type CourseLectureMutationResponse = z.infer<
  typeof courseLectureMutationResponseSchema
>;

export const courseOutlineResponseSchema = z.object({
  sections: z.array(courseSectionSchema),
});
export type CourseOutlineResponse = z.infer<typeof courseOutlineResponseSchema>;

export const lectureVideoUploadResponseSchema = z.object({
  item: courseLectureItemSchema,
  upload: bunnyDirectUploadAuthorizationSchema,
  sections: z.array(courseSectionSchema),
});
export type LectureVideoUploadResponse = z.infer<
  typeof lectureVideoUploadResponseSchema
>;

export const lectureAttachmentUploadResponseSchema = z.object({
  attemptId: z.uuid(),
  item: courseLectureItemSchema,
  upload: bunnyStorageDirectUploadAuthorizationSchema,
  sections: z.array(courseSectionSchema),
});
export type LectureAttachmentUploadResponse = z.infer<
  typeof lectureAttachmentUploadResponseSchema
>;

export const lectureItemMutationResponseSchema = z.object({
  item: courseLectureItemSchema,
  sections: z.array(courseSectionSchema),
});
export type LectureItemMutationResponse = z.infer<
  typeof lectureItemMutationResponseSchema
>;

export const teacherLectureQuizDetailResponseSchema = z.object({
  item: courseLectureItemSchema,
  quiz: lectureQuizDetailSchema,
});
export type TeacherLectureQuizDetailResponse = z.infer<
  typeof teacherLectureQuizDetailResponseSchema
>;

export const teacherLectureQuizMutationResponseSchema = z.object({
  item: courseLectureItemSchema,
  quiz: lectureQuizDetailSchema,
  sections: z.array(courseSectionSchema),
});
export type TeacherLectureQuizMutationResponse = z.infer<
  typeof teacherLectureQuizMutationResponseSchema
>;
