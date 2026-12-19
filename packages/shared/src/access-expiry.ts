import { z } from 'zod';

export const accessExpiryBoundsSchema = z.strictObject({
  maxEarlyExpiryDays: z.int().min(0).max(3650),
  maxLateExpiryDays: z.int().min(0).max(3650),
});
export type AccessExpiryBounds = z.infer<typeof accessExpiryBoundsSchema>;

export const setAccessExpirySchema = z.strictObject({
  targetType: z.enum(['LECTURE', 'PACKAGE']),
  targetId: z.uuid(),
  accessEndsOn: z.iso.date().nullable(),
});
export type SetAccessExpiry = z.infer<typeof setAccessExpirySchema>;

// Calendar dates only. The exclusive boundary is the next Cairo midnight.
export function accessEndDate(academicYear: string, offsetDays = 0): string {
  const year = Number(academicYear.slice(-4));
  return new Date(Date.UTC(year, 5, 30 + offsetDays))
    .toISOString()
    .slice(0, 10);
}
