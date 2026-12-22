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
  accessEndsOn: z.iso.date().optional(),
  lectureId: z.uuid(),
  pricePiasters: z.int32().positive(),
});
export type LecturePurchase = z.infer<typeof lecturePurchaseSchema>;

export const packagePurchaseSchema = lecturePurchaseSchema
  .omit({ lectureId: true })
  .extend({
    packageId: z.uuid().toLowerCase(),
    lectureIds: z.array(z.uuid().toLowerCase()).min(1),
    overlapLectureIds: z.array(z.uuid().toLowerCase()),
  });
export type PackagePurchase = z.infer<typeof packagePurchaseSchema>;

export const PURCHASE_STATUSES = ['COMPLETED', 'REFUNDED'] as const;
export const purchaseStatusSchema = z.enum(PURCHASE_STATUSES);
export type PurchaseStatus = z.infer<typeof purchaseStatusSchema>;

export const studentWalletSchema = z.object({
  access: z
    .object({
      lectureIds: z.array(z.uuid()),
      packageIds: z.array(z.uuid()),
      lectureExpiresAt: z.record(z.uuid(), z.iso.datetime()).optional(),
      packageExpiresAt: z.record(z.uuid(), z.iso.datetime()).optional(),
    })
    .optional(),
  balancePiasters: piastersSchema,
  topUpMethods: z.array(z.enum(TOP_UP_METHODS)).optional(),
  topUps: z.array(topUpSchema).optional(),
  activity: z.array(
    z.object({
      transactionId: z.uuid(),
      postedAt: z.iso.datetime(),
      refundOfTransactionId: z.uuid().optional(),
      purchase: z
        .object({
          id: z.uuid(),
          status: purchaseStatusSchema,
          entitlementId: z.uuid(),
          lectureId: z.uuid().optional(),
          packageId: z.uuid().optional(),
        })
        .refine(
          ({ lectureId, packageId }) =>
            Boolean(lectureId) !== Boolean(packageId),
        )
        .optional(),
      topUpMethod: z.literal('RECHARGE_CODE').optional(),
      descriptionAr: z.string().min(1),
      amountPiasters: piastersSchema,
    }),
  ),
});

export type StudentWallet = z.infer<typeof studentWalletSchema>;
