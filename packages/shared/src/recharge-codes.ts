import { z } from 'zod';

export const issueRechargeCodeBatchSchema = z.strictObject({
  valuePiasters: z.int32().positive(),
  quantity: z.int().positive().max(1000),
  expiresOn: z.iso.date(),
  teacherId: z.uuid().optional(),
});
export type IssueRechargeCodeBatch = z.infer<
  typeof issueRechargeCodeBatchSchema
>;

export const rechargeCodeBatchSummarySchema =
  issueRechargeCodeBatchSchema.extend({
    id: z.uuid(),
    createdAt: z.iso.datetime(),
    teacherId: z.uuid().nullable(),
  });
export type RechargeCodeBatchSummary = z.infer<
  typeof rechargeCodeBatchSummarySchema
>;
export const rechargeCodeBatchListSchema = z.object({
  batches: z.array(rechargeCodeBatchSummarySchema),
});

export const RECHARGE_CODE_STATUSES = [
  'ACTIVE',
  'REDEEMED',
  'REVOKED',
  'EXPIRED',
] as const;
export const rechargeCodeBatchSchema = rechargeCodeBatchSummarySchema.extend({
  codes: z.array(
    z.object({ code: z.string(), status: z.enum(RECHARGE_CODE_STATUSES) }),
  ),
});
export type RechargeCodeBatch = z.infer<typeof rechargeCodeBatchSchema>;
