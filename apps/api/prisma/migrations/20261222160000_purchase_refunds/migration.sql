-- The immutable reversal posting supplies the Refund time.
CREATE TABLE refunds (
    purchase_id UUID PRIMARY KEY REFERENCES purchases(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    transaction_id UUID NOT NULL UNIQUE REFERENCES ledger_transactions(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    admin_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TRIGGER immutable_refunds BEFORE UPDATE OR DELETE ON refunds
FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation();

ALTER TABLE purchases ADD CONSTRAINT refunded_earning_cannot_settle
    CHECK (status <> 'REFUNDED' OR settlement_transaction_id IS NULL);
