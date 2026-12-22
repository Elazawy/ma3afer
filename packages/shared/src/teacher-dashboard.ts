import { z } from 'zod';
import { payoutMinimumSchema, payoutRequestSchema } from './payouts.js';
import { purchaseStatusSchema } from './wallet.js';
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

export const teacherSaleSchema = z.object({
  id: z.uuid(),
  status: purchaseStatusSchema,
  postedAt: z.iso.datetime(),
  targetType: z.enum(['LECTURE', 'PACKAGE']),
  targetId: z.uuid(),
  title: z.string(),
  courseTitle: z.string(),
  pricePiasters: z.int32().positive(),
  commissionRateBps: z.int().min(0).max(10000),
  commissionPiasters: z.int32().nonnegative(),
  earningPiasters: z.int32().nonnegative(),
});
export type TeacherSale = z.infer<typeof teacherSaleSchema>;

export const teacherEarningsSchema = z.object({
  ...payoutMinimumSchema.shape,
  requestedPiasters: z.int().nonnegative(),
  spendablePiasters: z.int(),
  payoutRequests: z.array(payoutRequestSchema),
  pendingPiasters: z.int(),
  availablePiasters: z.int(),
  withdrawnPiasters: z.int().nonnegative(),
  batchDeductionsPiasters: z.int().nonnegative(),
  sales: z.array(teacherSaleSchema),
});
export type TeacherEarnings = z.infer<typeof teacherEarningsSchema>;

export const teacherDashboardResponseSchema = z.object({
  earnings: teacherEarningsSchema,
  user: currentUserSchema,
  profile: teacherProfileSchema,
  application: teacherDashboardApplicationSummarySchema,
  permissions: z.array(teachingPermissionItemSchema),
});
export type TeacherDashboardResponse = z.infer<
  typeof teacherDashboardResponseSchema
>;
