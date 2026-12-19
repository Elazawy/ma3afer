import { createHmac, timingSafeEqual } from 'node:crypto';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { z } from 'zod';

const id = z.int().positive();
const transaction = z.object({
  type: z.literal('TRANSACTION'),
  obj: z.object({
    amount_cents: z.int().positive(),
    created_at: z.iso.datetime({ local: true, offset: true }),
    currency: z.string(),
    error_occured: z.boolean(),
    has_parent_transaction: z.boolean(),
    id,
    integration_id: id,
    is_3d_secure: z.boolean(),
    is_auth: z.boolean(),
    is_capture: z.boolean(),
    is_refunded: z.boolean(),
    is_standalone_payment: z.boolean(),
    is_voided: z.boolean(),
    order: z.object({ id, merchant_order_id: z.string().nullish() }),
    owner: id,
    pending: z.boolean(),
    source_data: z.object({
      pan: z.string().nullable(),
      sub_type: z.string().nullable(),
      type: z.string(),
    }),
    success: z.boolean(),
  }),
});

export function verifyPaymobWebhook(body: unknown, hmac: unknown) {
  const key = process.env.PAYMOB_HMAC_SECRET?.trim();
  if (!key || typeof hmac !== 'string' || !/^[a-f0-9]{128}$/i.test(hmac)) {
    throw new UnauthorizedException();
  }
  const result = transaction.safeParse(body);
  if (!result.success) throw new BadRequestException();
  const o = result.data.obj;
  // Paymob Transaction Processed HMAC order. Only order.id is signed
  // within order, so merchant_order_id must never select a Wallet.
  const message = [
    o.amount_cents,
    o.created_at,
    o.currency,
    o.error_occured,
    o.has_parent_transaction,
    o.id,
    o.integration_id,
    o.is_3d_secure,
    o.is_auth,
    o.is_capture,
    o.is_refunded,
    o.is_standalone_payment,
    o.is_voided,
    o.order.id,
    o.owner,
    o.pending,
    o.source_data.pan,
    o.source_data.sub_type,
    o.source_data.type,
    o.success,
  ].join('');
  const digest = createHmac('sha512', key).update(message).digest();
  if (!timingSafeEqual(digest, Buffer.from(hmac, 'hex')))
    throw new UnauthorizedException();
  return o;
}
