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
  const payment = result.data.obj;
  // Paymob Transaction Processed HMAC order. Only order.id is signed
  // within order, so merchant_order_id must never select a Wallet.
  const message = [
    payment.amount_cents,
    payment.created_at,
    payment.currency,
    payment.error_occured,
    payment.has_parent_transaction,
    payment.id,
    payment.integration_id,
    payment.is_3d_secure,
    payment.is_auth,
    payment.is_capture,
    payment.is_refunded,
    payment.is_standalone_payment,
    payment.is_voided,
    payment.order.id,
    payment.owner,
    payment.pending,
    payment.source_data.pan,
    payment.source_data.sub_type,
    payment.source_data.type,
    payment.success,
  ].join('');
  const digest = createHmac('sha512', key).update(message).digest();
  if (!timingSafeEqual(digest, Buffer.from(hmac, 'hex')))
    throw new UnauthorizedException();
  return { ...payment, outcome: outcome(payment) };
}

function outcome(payment: z.infer<typeof transaction>['obj']) {
  if (
    payment.pending ||
    payment.is_voided ||
    payment.is_refunded ||
    payment.is_auth ||
    payment.is_capture ||
    payment.has_parent_transaction
  )
    return null;
  if (!payment.success || payment.error_occured) return 'FAILED';
  return payment.is_standalone_payment ? 'PAID' : null;
}

export const paymobWebhookSchema = z.toJSONSchema(transaction, {
  target: 'openapi-3.0',
  io: 'input',
});
