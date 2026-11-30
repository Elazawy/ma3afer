import { z } from 'zod';

export const healthStatusSchema = z.enum(['ok', 'degraded']);
export type HealthStatus = z.infer<typeof healthStatusSchema>;

export const databaseStatusSchema = z.enum(['up', 'down']);
export type DatabaseStatus = z.infer<typeof databaseStatusSchema>;

export const healthResponseSchema = z.object({
  status: healthStatusSchema,
  database: databaseStatusSchema,
  timestamp: z.iso.datetime(),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;
