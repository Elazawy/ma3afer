-- Run with psql "$DATABASE_URL" -f prisma/reconcile-ledger.sql from apps/api.
-- Inspect any valid=false rows. Account balances need not be zero. Each
-- transaction must be complete, and both transactions and the total must net
-- to zero. All three parts read the same PostgreSQL snapshot.
SELECT 'transaction' AS scope, t.id AS transaction_id, NULL::uuid AS account_id,
       NULL::text AS kind, NULL::uuid AS user_id,
       coalesce(sum(e.amount_piasters), 0) AS net_piasters,
       count(e.account_id) = t.entry_count AND sum(e.amount_piasters) = 0 AS valid
FROM ledger_transactions t
LEFT JOIN ledger_entries e ON e.transaction_id = t.id
GROUP BY t.id
UNION ALL
SELECT 'account', NULL, a.id, a.kind::text, a.user_id,
       coalesce(sum(e.amount_piasters), 0), NULL
FROM ledger_accounts a
LEFT JOIN ledger_entries e ON e.account_id = a.id
GROUP BY a.id
UNION ALL
SELECT 'total', NULL, NULL, NULL, NULL,
       coalesce(sum(amount_piasters), 0), coalesce(sum(amount_piasters), 0) = 0
FROM ledger_entries
ORDER BY scope, kind, user_id, transaction_id;
