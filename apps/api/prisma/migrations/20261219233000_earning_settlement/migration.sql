ALTER TABLE platform_settings ADD COLUMN earning_hold_days INTEGER NOT NULL DEFAULT 7
    CHECK (earning_hold_days >= 0);

ALTER TABLE purchases ADD COLUMN settlement_transaction_id UUID UNIQUE
    REFERENCES ledger_transactions(id) ON DELETE RESTRICT ON UPDATE RESTRICT;

CREATE INDEX purchases_pending_earnings_idx ON purchases (id)
    WHERE status = 'COMPLETED' AND earning_piasters > 0 AND settlement_transaction_id IS NULL;
