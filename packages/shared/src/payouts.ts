import { z } from 'zod';

const amount = z.int32().positive();

export const setPayoutMinimumSchema = z.strictObject({
  minimumPayoutPiasters: amount,
});

export const payoutMinimumSchema = z.object({
  minimumPayoutPiasters: amount.nullable(),
});

export const PAYOUT_METHODS = [
  'BANK_TRANSFER',
  'INSTAPAY',
  'MOBILE_WALLET',
] as const;
const payment = {
  amountPiasters: amount,
  method: z.enum(PAYOUT_METHODS),
};

export const submitPayoutSchema = z.strictObject({
  teacherId: z.uuid(),
  requestId: z.uuid(),
  ...payment,
  ...setPayoutMinimumSchema.shape,
  spendablePiasters: z.int().nonnegative(),
});
export type SubmitPayout = z.infer<typeof submitPayoutSchema>;

export function isEligiblePayoutAmount({
  amountPiasters,
  minimumPayoutPiasters,
  spendablePiasters,
}: SubmitPayout): boolean {
  return (
    amountPiasters >= minimumPayoutPiasters &&
    amountPiasters <= spendablePiasters
  );
}

export const PAYOUT_DECISIONS = ['APPROVED', 'REJECTED'] as const;
export const PAYOUT_STATUSES = [
  'REQUESTED',
  ...PAYOUT_DECISIONS,
  'PAID',
] as const;

export const payoutRequestSchema = z.object({
  id: z.uuid(),
  ...payment,
  submittedAt: z.iso.datetime(),
  status: z.enum(PAYOUT_STATUSES),
});
export type PayoutRequest = z.infer<typeof payoutRequestSchema>;

export const pendingPayoutSchema = payoutRequestSchema.extend({
  status: z.literal('REQUESTED'),
  teacherId: z.uuid(),
  teacherName: z.string().nullable(),
});
export type PendingPayout = z.infer<typeof pendingPayoutSchema>;

export const approvedPayoutSchema = pendingPayoutSchema.extend({
  status: z.literal('APPROVED'),
});
export type ApprovedPayout = z.infer<typeof approvedPayoutSchema>;

export const decidePayoutSchema = z.strictObject({
  status: z.enum(PAYOUT_DECISIONS),
});
export type PayoutDecision = z.infer<typeof decidePayoutSchema>['status'];

export const payoutDecisionReceiptSchema = decidePayoutSchema.extend({
  id: z.uuid(),
  reviewedAt: z.iso.datetime(),
  reviewedById: z.uuid(),
});
export type PayoutDecisionReceipt = z.infer<typeof payoutDecisionReceiptSchema>;

export const PAYOUT_REFERENCE_MAX_LENGTH = 200;

export const recordPayoutSchema = z.strictObject({
  reference: z
    .string()
    .trim()
    .min(1)
    .max(PAYOUT_REFERENCE_MAX_LENGTH)
    .regex(/^[^\p{Cc}]+$/u)
    .regex(/[^\p{Default_Ignorable_Code_Point}\p{Z}\p{C}\p{M}]/u),
});

export const payoutPaymentReceiptSchema = payoutRequestSchema.extend({
  status: z.literal('PAID'),
  paidById: z.uuid(),
  paidAt: z.iso.datetime(),
});
export type PayoutPaymentReceipt = z.infer<typeof payoutPaymentReceiptSchema>;

export function payoutAnchor(id: string) {
  return 'payout-' + id;
}
