import { z } from 'zod';

// Bound the amount of work in one issuance or printable download.
export const MAX_RECHARGE_CODES_PER_BATCH = 1000;

export function rechargeDateInCairo(now: Date): string {
  return now.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
}

export const issueRechargeCodeBatchSchema = z.strictObject({
  valuePiasters: z.int32().positive(),
  quantity: z.int().positive().max(MAX_RECHARGE_CODES_PER_BATCH),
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

export const MAX_RECHARGE_CODE_LENGTH = 64;

export const redeemRechargeCodeSchema = z.strictObject({
  code: z.string().trim().min(1).max(MAX_RECHARGE_CODE_LENGTH).toUpperCase(),
});
