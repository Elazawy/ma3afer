import { z } from 'zod';
import { piastersSchema } from './money.js';

export const studentWalletSchema = z.object({
  balancePiasters: piastersSchema,
  activity: z.array(
    z.object({
      transactionId: z.uuid(),
      postedAt: z.iso.datetime(),
      topUpMethod: z.literal('RECHARGE_CODE').optional(),
      descriptionAr: z.string().min(1),
      amountPiasters: piastersSchema,
    }),
  ),
});

export type StudentWallet = z.infer<typeof studentWalletSchema>;
