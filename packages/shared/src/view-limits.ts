import { z } from 'zod';

export const DEFAULT_VIEW_LIMIT = 4;
export const viewLimitSchema = z.int32().positive();
export const viewLimitBoundsSchema = z
  .strictObject({
    minViewLimit: viewLimitSchema,
    maxViewLimit: viewLimitSchema,
  })
  .refine(({ minViewLimit, maxViewLimit }) => minViewLimit <= maxViewLimit, {
    error: 'الحد الأدنى للمشاهدات أكبر من الحد الأقصى.',
  });
export type ViewLimitBounds = z.infer<typeof viewLimitBoundsSchema>;

export const setViewLimitSchema = z.strictObject({
  targetType: z.enum(['LECTURE', 'PACKAGE']),
  targetId: z.uuid(),
  viewLimit: viewLimitSchema,
});
export type SetViewLimit = z.infer<typeof setViewLimitSchema>;
