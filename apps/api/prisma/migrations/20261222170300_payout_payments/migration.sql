ALTER TYPE "PayoutRequestStatus" ADD VALUE 'PAID';

ALTER TABLE "payout_requests"
    ADD COLUMN "payment_reference" TEXT,
    ADD COLUMN "paid_at" TIMESTAMPTZ(3),
    ADD COLUMN "paid_by_id" UUID REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    ADD COLUMN "transaction_id" UUID UNIQUE REFERENCES "ledger_transactions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    ADD CONSTRAINT "payout_requests_payment_check" CHECK (
        CASE WHEN "status"::text = 'PAID' THEN
            "payment_reference" IS NOT NULL AND btrim("payment_reference") <> ''
            AND "paid_at" IS NOT NULL AND "paid_by_id" IS NOT NULL AND "transaction_id" IS NOT NULL
        ELSE
            "payment_reference" IS NULL AND "paid_at" IS NULL AND "paid_by_id" IS NULL AND "transaction_id" IS NULL
        END
    );
