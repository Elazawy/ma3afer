-- Run with psql "$DATABASE_URL" -f prisma/reconcile-ledger.sql from apps/api.
-- Inspect any valid=false rows. Account balances need not be zero. Each
-- transaction must be complete, and both transactions and the total must net
-- to zero. All checks read the same PostgreSQL snapshot.
SELECT 'transaction' AS scope, t.id AS transaction_id, NULL::uuid AS account_id,
       NULL::text AS kind, NULL::uuid AS user_id,
       coalesce(sum(e.amount_piasters), 0) AS net_piasters,
       count(e.account_id) = t.entry_count AND sum(e.amount_piasters) = 0
       AND (p.id IS NULL OR (
           (p.status = 'REFUNDED') = EXISTS (SELECT 1 FROM refunds WHERE purchase_id = p.id)
           AND p.commission_piasters = round(p.price_piasters::numeric * p.commission_rate_bps / 10000)
           AND sum(e.amount_piasters) FILTER (
               WHERE a.kind = 'STUDENT_WALLET' AND a.user_id = access.student_id
           ) IS NOT DISTINCT FROM -p.price_piasters
           AND coalesce(sum(e.amount_piasters) FILTER (
               WHERE a.kind = 'TEACHER_PENDING' AND a.user_id = p.teacher_id
           ), 0) = p.earning_piasters
           AND coalesce(sum(e.amount_piasters) FILTER (
               WHERE a.kind = 'PLATFORM_REVENUE'
           ), 0) = p.commission_piasters
       ))
       -- Each Refund leg must exactly negate the original account's entry.
       AND (refunded.id IS NULL OR (
           refunded.status = 'REFUNDED' AND refunded.settlement_transaction_id IS NULL
           AND revoked.revoked_at IS NOT NULL
           AND t.entry_count = sale.entry_count
           AND count(original.account_id) = t.entry_count
           AND bool_and(e.amount_piasters = -original.amount_piasters)
       ))
       AND (settled.id IS NULL OR (
           t.entry_count = 2
           AND sum(e.amount_piasters) FILTER (
               WHERE a.kind = 'TEACHER_PENDING' AND a.user_id = settled.teacher_id
           ) IS NOT DISTINCT FROM -settled.earning_piasters
           AND sum(e.amount_piasters) FILTER (
               WHERE a.kind = 'TEACHER_AVAILABLE' AND a.user_id = settled.teacher_id
           ) IS NOT DISTINCT FROM settled.earning_piasters
       ))
       AND (payout.id IS NULL OR (
           t.entry_count = 2
           AND sum(e.amount_piasters) FILTER (
               WHERE a.kind = 'TEACHER_AVAILABLE' AND a.user_id = payout.teacher_id
           ) IS NOT DISTINCT FROM -payout.amount_piasters
           AND sum(e.amount_piasters) FILTER (
               WHERE a.kind = 'PAYOUT_CLEARING'
           ) IS NOT DISTINCT FROM payout.amount_piasters
       ))
       AND (batch.id IS NULL OR (
           t.entry_count = 2
           AND batch.quantity = (SELECT count(*) FROM content_codes WHERE batch_id = batch.id)
           AND sum(e.amount_piasters) FILTER (
               WHERE a.kind = 'TEACHER_AVAILABLE' AND a.user_id = batch.teacher_id
           ) IS NOT DISTINCT FROM -batch.commission_piasters
           AND sum(e.amount_piasters) FILTER (
               WHERE a.kind = 'PLATFORM_REVENUE'
           ) IS NOT DISTINCT FROM batch.commission_piasters
       )) AS valid, coalesce(p.commission_rate_bps, refunded.commission_rate_bps, batch.commission_rate_bps) AS commission_rate_bps
FROM ledger_transactions t
LEFT JOIN ledger_entries e ON e.transaction_id = t.id
LEFT JOIN ledger_accounts a ON a.id = e.account_id
LEFT JOIN purchases p ON p.transaction_id = t.id
LEFT JOIN refunds r ON r.transaction_id = t.id
LEFT JOIN purchases refunded ON refunded.id = r.purchase_id
LEFT JOIN entitlements revoked ON revoked.id = refunded.entitlement_id
LEFT JOIN ledger_transactions sale ON sale.id = refunded.transaction_id
LEFT JOIN ledger_entries original ON original.transaction_id = sale.id AND original.account_id = e.account_id
LEFT JOIN purchases settled ON settled.settlement_transaction_id = t.id
LEFT JOIN entitlements access ON access.id = p.entitlement_id
LEFT JOIN content_code_batches batch ON batch.transaction_id = t.id
LEFT JOIN payout_requests payout ON payout.transaction_id = t.id
GROUP BY t.id, p.id, settled.id, access.student_id, batch.id, refunded.id, revoked.revoked_at, sale.entry_count, payout.id
UNION ALL
-- A zero-rate batch has no Ledger Transaction to join above.
SELECT 'batch', NULL, NULL, 'CONTENT_CODE', b.teacher_id, 0,
       count(c.code) = b.quantity, b.commission_rate_bps
FROM content_code_batches b
LEFT JOIN content_codes c ON c.batch_id = b.id
WHERE b.transaction_id IS NULL
GROUP BY b.id
UNION ALL
SELECT 'account', NULL, a.id, a.kind::text, a.user_id,
       coalesce(sum(e.amount_piasters), 0), NULL, NULL
FROM ledger_accounts a
LEFT JOIN ledger_entries e ON e.account_id = a.id
GROUP BY a.id
UNION ALL
SELECT 'total', NULL, NULL, NULL, NULL,
       coalesce(sum(amount_piasters), 0), coalesce(sum(amount_piasters), 0) = 0, NULL
FROM ledger_entries
ORDER BY scope, kind, user_id, transaction_id;
