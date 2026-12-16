import { z } from 'zod';
import { teacherProfileSchema } from './teacher-profile.js';
import { currentUserSchema } from './auth.js';
import {
  MAX_TEACHER_EXPERIENCE_YEARS,
  teachingPermissionItemSchema,
} from './teacher-application.js';

export const teacherDashboardApplicationSummarySchema = z.object({
  id: z.uuid(),
  status: z.literal('APPROVED'),
  phone: z.string().nullable(),
  phoneVerified: z.boolean(),
  phoneVerifiedAt: z.string().nullable(),
  yearsOfExperience: z
    .number()
    .int()
    .min(0)
    .max(MAX_TEACHER_EXPERIENCE_YEARS)
    .nullable(),
  approvedAt: z.string().nullable(),
});
export type TeacherDashboardApplicationSummary = z.infer<
  typeof teacherDashboardApplicationSummarySchema
>;

export const teacherDashboardResponseSchema = z.object({
  user: currentUserSchema,
  profile: teacherProfileSchema,
  application: teacherDashboardApplicationSummarySchema,
  permissions: z.array(teachingPermissionItemSchema),
});
export type TeacherDashboardResponse = z.infer<
  typeof teacherDashboardResponseSchema
>;
