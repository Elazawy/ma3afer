import { z } from 'zod';
import { asPiasters, piastersSchema } from './money.js';

export const TOP_UP_METHODS = ['CARD', 'MOBILE_WALLET', 'KIOSK'] as const;
export const startTopUpSchema = z.strictObject({
  method: z.enum(TOP_UP_METHODS),
  amountPiasters: z.int32().positive().transform(asPiasters),
});
export type StartTopUp = z.infer<typeof startTopUpSchema>;

export const TOP_UP_STATUSES = [
  'PENDING',
  'PAID',
  'FAILED',
  'EXPIRED',
] as const;
export const topUpSchema = startTopUpSchema.extend({
  id: z.uuid(),
  status: z.enum(TOP_UP_STATUSES),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  checkoutUrl: z
    .url({ protocol: /^https$/, hostname: /^accept\.paymob\.com$/ })
    .optional(),
  transactionId: z.uuid().optional(),
});
export type WalletTopUp = z.infer<typeof topUpSchema>;

export const lecturePurchaseSchema = z.strictObject({
  expectedUserId: z.uuid(),
  lectureId: z.uuid(),
  pricePiasters: z.int32().positive(),
});
export type LecturePurchase = z.infer<typeof lecturePurchaseSchema>;

export const studentWalletSchema = z.object({
  balancePiasters: piastersSchema,
  topUpMethods: z.array(z.enum(TOP_UP_METHODS)).optional(),
  topUps: z.array(topUpSchema).optional(),
  activity: z.array(
    z.object({
      transactionId: z.uuid(),
      postedAt: z.iso.datetime(),
      purchase: z
        .object({
          id: z.uuid(),
          status: z.literal('COMPLETED'),
          entitlementId: z.uuid(),
          lectureId: z.uuid(),
        })
        .optional(),
      topUpMethod: z.literal('RECHARGE_CODE').optional(),
      descriptionAr: z.string().min(1),
      amountPiasters: piastersSchema,
    }),
  ),
});

export type StudentWallet = z.infer<typeof studentWalletSchema>;
