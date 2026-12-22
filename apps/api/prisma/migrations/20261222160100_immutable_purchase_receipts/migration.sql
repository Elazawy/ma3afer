-- Only status and settlement may change after posting a sale.
CREATE TRIGGER immutable_purchase_receipt
BEFORE UPDATE OF id, transaction_id, entitlement_id, teacher_id, price_piasters,
    commission_rate_bps, commission_piasters, earning_piasters OR DELETE ON purchases
FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation();
