-- Run with psql "$DATABASE_URL" -f prisma/reconcile-ledger.sql from apps/api.
-- Every transaction and the total must net to zero. Account rows are signed
-- balances (credits minus debits), all from the same PostgreSQL snapshot.
SELECT CASE
         WHEN grouping(e.transaction_id) = 0 THEN 'transaction'
         WHEN grouping(a.id) = 0 THEN 'account'
         ELSE 'total'
       END AS scope,
       e.transaction_id, a.id AS account_id, a.kind::text AS kind, a.user_id,
       coalesce(sum(e.amount_piasters), 0) AS net_piasters
FROM ledger_accounts a
LEFT JOIN ledger_entries e ON e.account_id = a.id
GROUP BY GROUPING SETS ((e.transaction_id), (a.id, a.kind, a.user_id), ())
HAVING grouping(e.transaction_id) = 1 OR e.transaction_id IS NOT NULL
ORDER BY scope, kind, user_id, transaction_id;
