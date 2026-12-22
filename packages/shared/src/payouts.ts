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

export const payoutRequestSchema = z.object({
  id: z.uuid(),
  ...payment,
  submittedAt: z.iso.datetime(),
  status: z.literal('REQUESTED'),
});
export type PayoutRequest = z.infer<typeof payoutRequestSchema>;
