CREATE TYPE "PayoutMethod" AS ENUM ('BANK_TRANSFER', 'INSTAPAY', 'MOBILE_WALLET');
CREATE TYPE "PayoutRequestStatus" AS ENUM ('REQUESTED');

CREATE TABLE "payout_requests" (
    "id" UUID PRIMARY KEY,
    "teacher_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    "request_id" UUID NOT NULL,
    "amount_piasters" INTEGER NOT NULL,
    "method" "PayoutMethod" NOT NULL,
    "status" "PayoutRequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "minimum_payout_piasters" INTEGER NOT NULL CHECK ("minimum_payout_piasters" > 0),
    "spendable_piasters" BIGINT NOT NULL,
    CHECK ("amount_piasters" BETWEEN "minimum_payout_piasters" AND "spendable_piasters"),
    UNIQUE ("teacher_id", "request_id")
);

CREATE INDEX "payout_requests_teacher_id_submitted_at_idx" ON "payout_requests" ("teacher_id", "submitted_at");
