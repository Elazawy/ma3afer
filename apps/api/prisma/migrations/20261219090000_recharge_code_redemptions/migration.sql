ALTER TABLE "recharge_codes"
    ADD COLUMN "redeemed_by_id" UUID REFERENCES "student_profiles"("user_id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    ADD COLUMN "transaction_id" UUID UNIQUE REFERENCES "ledger_transactions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    ADD CONSTRAINT "complete_redemption" CHECK (
        num_nonnulls("redeemed_at", "redeemed_by_id", "transaction_id") IN (0, 3)
    );
