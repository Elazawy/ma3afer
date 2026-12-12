import { z } from 'zod';

export const CATALOG_ERROR_CODES = {
  CATALOG_NOT_FOUND: 'CATALOG_NOT_FOUND',
  CATALOG_DUPLICATE: 'CATALOG_DUPLICATE',
  CATALOG_IN_USE: 'CATALOG_IN_USE',
  INVALID_GRADE_TRACK_PAIRING: 'INVALID_GRADE_TRACK_PAIRING',
} as const;

export type CatalogErrorCode =
  (typeof CATALOG_ERROR_CODES)[keyof typeof CATALOG_ERROR_CODES];

export const CATALOG_NAME_AR_ERROR_AR =
  'يرجى إدخال الاسم باللغة العربية (من حرفين إلى 120 حرفاً).';
export const CATALOG_SLUG_ERROR_AR =
  'المعرّف المختصر (slug) يجب أن يحتوي على حروف إنجليزية صغيرة وأرقام وشرطات فقط (من حرفين إلى 80 حرفاً).';

const CATALOG_NAME_AR_PATTERN =
  /^(?=.*[\u0621-\u064A\u0671])(?:[\u0621-\u064A\u0671][\u064B-\u065F\u0670]*|[0-9\u0660-\u0669\s()\-/])+$/;
const CATALOG_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const catalogEntityIdSchema = z.uuid({ error: 'المعرّف غير صالح.' });

export const catalogNameArSchema = z
  .string({ error: CATALOG_NAME_AR_ERROR_AR })
  .transform((value) => value.trim().replace(/\s+/g, ' '))
  .refine(
    (value) =>
      value.length >= 2 &&
      value.length <= 120 &&
      CATALOG_NAME_AR_PATTERN.test(value),
    { message: CATALOG_NAME_AR_ERROR_AR },
  );

export const catalogSlugSchema = z
  .string({ error: CATALOG_SLUG_ERROR_AR })
  .transform((value) => value.trim().toLowerCase())
  .refine(
    (value) =>
      value.length >= 2 &&
      value.length <= 80 &&
      CATALOG_SLUG_PATTERN.test(value),
    { message: CATALOG_SLUG_ERROR_AR },
  );

export const catalogSortOrderSchema = z
  .number({ error: 'ترتيب العرض يجب أن يكون رقماً صحيحاً.' })
  .int({ error: 'ترتيب العرض يجب أن يكون رقماً صحيحاً.' })
  .min(0, { error: 'ترتيب العرض لا يمكن أن يكون سالباً.' })
  .max(10000, { error: 'ترتيب العرض يتجاوز الحد المسموح.' });

function hasAtLeastOneDefinedField(value: Record<string, unknown>): boolean {
  return Object.values(value).some((field) => field !== undefined);
}

const EMPTY_UPDATE_ERROR_AR = 'يجب تحديد حقل واحد على الأقل للتحديث.';

export const trackSystemSchema = z.enum(['GENERAL_SECONDARY', 'BACCALAUREATE']);
export type TrackSystem = z.infer<typeof trackSystemSchema>;

export const trackItemSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  nameAr: z.string(),
  system: trackSystemSchema,
  sortOrder: z.number().int(),
});
export type TrackItem = z.infer<typeof trackItemSchema>;

export const gradeSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  nameAr: z.string(),
  sortOrder: z.number().int(),
});
export type GradeSummary = z.infer<typeof gradeSummarySchema>;

export const gradeWithTracksSchema = gradeSummarySchema.extend({
  tracks: z.array(trackItemSchema),
});
export type GradeWithTracks = z.infer<typeof gradeWithTracksSchema>;

export const academicCatalogResponseSchema = z.object({
  grades: z.array(gradeWithTracksSchema),
});
export type AcademicCatalogResponse = z.infer<
  typeof academicCatalogResponseSchema
>;

export const subjectItemSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  nameAr: z.string(),
  sortOrder: z.number().int(),
});
export type SubjectItem = z.infer<typeof subjectItemSchema>;

export const gradeTrackSubjectsResponseSchema = z.object({
  grade: gradeSummarySchema,
  track: trackItemSchema,
  subjects: z.array(subjectItemSchema),
});
export type GradeTrackSubjectsResponse = z.infer<
  typeof gradeTrackSubjectsResponseSchema
>;

export const gradeWithOfferedSubjectsSchema = gradeSummarySchema.extend({
  subjects: z.array(subjectItemSchema),
});
export type GradeWithOfferedSubjects = z.infer<
  typeof gradeWithOfferedSubjectsSchema
>;

export const teachingCatalogResponseSchema = z.object({
  grades: z.array(gradeWithOfferedSubjectsSchema),
});
export type TeachingCatalogResponse = z.infer<
  typeof teachingCatalogResponseSchema
>;

export const createGradeInputSchema = z.object({
  nameAr: catalogNameArSchema,
  slug: catalogSlugSchema.optional(),
  sortOrder: catalogSortOrderSchema.optional(),
});
export type CreateGradeInput = z.infer<typeof createGradeInputSchema>;

export const updateGradeInputSchema = z
  .object({
    nameAr: catalogNameArSchema.optional(),
    slug: catalogSlugSchema.optional(),
    sortOrder: catalogSortOrderSchema.optional(),
  })
  .refine(hasAtLeastOneDefinedField, { message: EMPTY_UPDATE_ERROR_AR });
export type UpdateGradeInput = z.infer<typeof updateGradeInputSchema>;

export const createTrackInputSchema = z.object({
  nameAr: catalogNameArSchema,
  slug: catalogSlugSchema.optional(),
  system: trackSystemSchema,
  sortOrder: catalogSortOrderSchema.optional(),
});
export type CreateTrackInput = z.infer<typeof createTrackInputSchema>;

export const updateTrackInputSchema = z
  .object({
    nameAr: catalogNameArSchema.optional(),
    slug: catalogSlugSchema.optional(),
    system: trackSystemSchema.optional(),
    sortOrder: catalogSortOrderSchema.optional(),
  })
  .refine(hasAtLeastOneDefinedField, { message: EMPTY_UPDATE_ERROR_AR });
export type UpdateTrackInput = z.infer<typeof updateTrackInputSchema>;

export const associateGradeTrackInputSchema = z.object({
  trackId: catalogEntityIdSchema,
  sortOrder: catalogSortOrderSchema.optional(),
});
export type AssociateGradeTrackInput = z.infer<
  typeof associateGradeTrackInputSchema
>;

export const createSubjectInputSchema = z.object({
  nameAr: catalogNameArSchema,
  slug: catalogSlugSchema.optional(),
  sortOrder: catalogSortOrderSchema.optional(),
});
export type CreateSubjectInput = z.infer<typeof createSubjectInputSchema>;

export const updateSubjectInputSchema = z
  .object({
    nameAr: catalogNameArSchema.optional(),
    slug: catalogSlugSchema.optional(),
    sortOrder: catalogSortOrderSchema.optional(),
  })
  .refine(hasAtLeastOneDefinedField, { message: EMPTY_UPDATE_ERROR_AR });
export type UpdateSubjectInput = z.infer<typeof updateSubjectInputSchema>;

export const createSubjectOfferingInputSchema = z.object({
  subjectId: catalogEntityIdSchema,
  gradeId: catalogEntityIdSchema,
  trackId: catalogEntityIdSchema,
  sortOrder: catalogSortOrderSchema.optional(),
});
export type CreateSubjectOfferingInput = z.infer<
  typeof createSubjectOfferingInputSchema
>;

export const updateSubjectOfferingInputSchema = z
  .object({
    subjectId: catalogEntityIdSchema.optional(),
    gradeId: catalogEntityIdSchema.optional(),
    trackId: catalogEntityIdSchema.optional(),
    sortOrder: catalogSortOrderSchema.optional(),
  })
  .refine(hasAtLeastOneDefinedField, { message: EMPTY_UPDATE_ERROR_AR });
export type UpdateSubjectOfferingInput = z.infer<
  typeof updateSubjectOfferingInputSchema
>;

export const listSubjectOfferingsQuerySchema = z.object({
  gradeId: catalogEntityIdSchema.optional(),
  trackId: catalogEntityIdSchema.optional(),
  subjectId: catalogEntityIdSchema.optional(),
});
export type ListSubjectOfferingsQuery = z.infer<
  typeof listSubjectOfferingsQuerySchema
>;

export const adminGradeTrackItemSchema = trackItemSchema.extend({
  studentCount: z.number().int().min(0),
  subjectOfferingCount: z.number().int().min(0),
});
export type AdminGradeTrackItem = z.infer<typeof adminGradeTrackItemSchema>;

export const adminGradeItemSchema = gradeSummarySchema.extend({
  studentCount: z.number().int().min(0),
  subjectOfferingCount: z.number().int().min(0),
  tracks: z.array(adminGradeTrackItemSchema),
});
export type AdminGradeItem = z.infer<typeof adminGradeItemSchema>;

export const adminGradesResponseSchema = z.object({
  grades: z.array(adminGradeItemSchema),
});
export type AdminGradesResponse = z.infer<typeof adminGradesResponseSchema>;

export const adminTrackItemSchema = trackItemSchema.extend({
  gradeCount: z.number().int().min(0),
  studentCount: z.number().int().min(0),
  subjectOfferingCount: z.number().int().min(0),
});
export type AdminTrackItem = z.infer<typeof adminTrackItemSchema>;

export const adminTracksResponseSchema = z.object({
  tracks: z.array(adminTrackItemSchema),
});
export type AdminTracksResponse = z.infer<typeof adminTracksResponseSchema>;

export const adminSubjectItemSchema = subjectItemSchema.extend({
  offeringCount: z.number().int().min(0),
});
export type AdminSubjectItem = z.infer<typeof adminSubjectItemSchema>;

export const adminSubjectsResponseSchema = z.object({
  subjects: z.array(adminSubjectItemSchema),
});
export type AdminSubjectsResponse = z.infer<typeof adminSubjectsResponseSchema>;

export const adminSubjectOfferingItemSchema = z.object({
  id: z.uuid(),
  subjectId: z.uuid(),
  gradeId: z.uuid(),
  trackId: z.uuid(),
  sortOrder: z.number().int(),
  subject: subjectItemSchema,
  grade: gradeSummarySchema,
  track: trackItemSchema,
});
export type AdminSubjectOfferingItem = z.infer<
  typeof adminSubjectOfferingItemSchema
>;

export const adminSubjectOfferingsResponseSchema = z.object({
  offerings: z.array(adminSubjectOfferingItemSchema),
});
export type AdminSubjectOfferingsResponse = z.infer<
  typeof adminSubjectOfferingsResponseSchema
>;

export const catalogDeleteResponseSchema = z.object({
  deleted: z.literal(true),
  id: z.uuid(),
});
export type CatalogDeleteResponse = z.infer<typeof catalogDeleteResponseSchema>;

export const gradeTrackDeleteResponseSchema = z.object({
  deleted: z.literal(true),
  gradeId: z.uuid(),
  trackId: z.uuid(),
});
export type GradeTrackDeleteResponse = z.infer<
  typeof gradeTrackDeleteResponseSchema
>;

export const EGYPTIAN_GOVERNORATES = [
  { code: 'CAIRO', nameAr: 'القاهرة' },
  { code: 'GIZA', nameAr: 'الجيزة' },
  { code: 'ALEXANDRIA', nameAr: 'الإسكندرية' },
  { code: 'QALYUBIA', nameAr: 'القليوبية' },
  { code: 'SHARQIA', nameAr: 'الشرقية' },
  { code: 'DAKAHLIA', nameAr: 'الدقهلية' },
  { code: 'GHARBIA', nameAr: 'الغربية' },
  { code: 'MONUFIA', nameAr: 'المنوفية' },
  { code: 'BEHEIRA', nameAr: 'البحيرة' },
  { code: 'KAFR_EL_SHEIKH', nameAr: 'كفر الشيخ' },
  { code: 'DAMIETTA', nameAr: 'دمياط' },
  { code: 'PORT_SAID', nameAr: 'بورسعيد' },
  { code: 'ISMAILIA', nameAr: 'الإسماعيلية' },
  { code: 'SUEZ', nameAr: 'السويس' },
  { code: 'FAYOUM', nameAr: 'الفيوم' },
  { code: 'BENI_SUEF', nameAr: 'بني سويف' },
  { code: 'MINYA', nameAr: 'المنيا' },
  { code: 'ASYUT', nameAr: 'أسيوط' },
  { code: 'SOHAG', nameAr: 'سوهاج' },
  { code: 'QENA', nameAr: 'قنا' },
  { code: 'LUXOR', nameAr: 'الأقصر' },
  { code: 'ASWAN', nameAr: 'أسوان' },
  { code: 'RED_SEA', nameAr: 'البحر الأحمر' },
  { code: 'NEW_VALLEY', nameAr: 'الوادي الجديد' },
  { code: 'MATROUH', nameAr: 'مطروح' },
  { code: 'NORTH_SINAI', nameAr: 'شمال سيناء' },
  { code: 'SOUTH_SINAI', nameAr: 'جنوب سيناء' },
] as const;

export type EgyptianGovernorate =
  (typeof EGYPTIAN_GOVERNORATES)[number]['code'];

const GOVERNORATE_CODES = EGYPTIAN_GOVERNORATES.map((g) => g.code) as [
  EgyptianGovernorate,
  ...EgyptianGovernorate[],
];

const GOVERNORATE_NAME_BY_CODE = new Map<EgyptianGovernorate, string>(
  EGYPTIAN_GOVERNORATES.map((g) => [g.code, g.nameAr]),
);

export const egyptianGovernorateSchema = z.enum(GOVERNORATE_CODES, {
  error: 'يرجى اختيار المحافظة.',
});

/**
 * Returns the canonical Arabic display name for an Egyptian governorate code.
 */
export function getGovernorateNameAr(code: EgyptianGovernorate): string {
  return GOVERNORATE_NAME_BY_CODE.get(code) ?? code;
}
