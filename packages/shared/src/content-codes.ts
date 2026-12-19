import { z } from 'zod';

export const MAX_CONTENT_CODES_PER_BATCH = 1000;
export const CONTENT_CODE_TARGETS = ['LECTURE', 'PACKAGE'] as const;

const target = z.strictObject({
  targetType: z.enum(CONTENT_CODE_TARGETS),
  targetId: z.uuid(),
  pricePiasters: z.int32().positive(),
});
const rate = z.int().min(0).max(10000);
const terms = target.extend({
  quantity: z.int().positive().max(MAX_CONTENT_CODES_PER_BATCH),
  expiresOn: z.iso.date(),
  commissionRateBps: rate,
});
export const issueContentCodeBatchSchema = terms.extend({
  requestId: z.uuid(),
});
export type IssueContentCodeBatch = z.infer<typeof issueContentCodeBatchSchema>;

// Round half up once for the batch. The intermediate product can exceed 2^53.
export function batchCommissionPiasters(
  pricePiasters: number,
  quantity: number,
  rateBps: number,
) {
  return Number(
    (BigInt(pricePiasters) * BigInt(quantity) * BigInt(rateBps) + 5000n) /
      10000n,
  );
}

const summary = terms.extend({
  id: z.uuid(),
  title: z.string(),
  createdAt: z.iso.datetime(),
  commissionPiasters: z.int32().nonnegative(),
});
export const contentCodeWorkspaceSchema = z.object({
  commissionRateBps: rate,
  availablePiasters: z.int(),
  targets: z.array(
    target.extend({ title: z.string(), courseTitle: z.string() }),
  ),
  batches: z.array(summary),
});
export type ContentCodeWorkspace = z.infer<typeof contentCodeWorkspaceSchema>;

export const CONTENT_CODE_STATUSES = [
  'ACTIVE',
  'REDEEMED',
  'REVOKED',
  'EXPIRED',
] as const;
export const contentCodeBatchSchema = summary.extend({
  codes: z.array(
    z.object({ code: z.string(), status: z.enum(CONTENT_CODE_STATUSES) }),
  ),
});
export type ContentCodeBatch = z.infer<typeof contentCodeBatchSchema>;

export const MAX_CONTENT_CODE_LENGTH = 64;
export const redeemContentCodeSchema = z.strictObject({
  expectedUserId: z.uuid().optional(),
  code: z.string().trim().min(1).max(MAX_CONTENT_CODE_LENGTH).toUpperCase(),
});

export const contentCodeRedemptionSchema = target
  .omit({ pricePiasters: true })
  .extend({
    title: z.string(),
    courseId: z.uuid(),
    expiresAt: z.iso.datetime(),
  });
export type ContentCodeRedemption = z.infer<typeof contentCodeRedemptionSchema>;
