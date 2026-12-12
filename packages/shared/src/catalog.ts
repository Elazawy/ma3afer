import { z } from 'zod';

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
