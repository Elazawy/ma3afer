ALTER TYPE "PayoutRequestStatus" ADD VALUE 'APPROVED';
ALTER TYPE "PayoutRequestStatus" ADD VALUE 'REJECTED';

ALTER TABLE "payout_requests"
    ADD COLUMN "reviewed_at" TIMESTAMPTZ(3),
    ADD COLUMN "reviewed_by_id" UUID REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    ADD CONSTRAINT "payout_requests_review_check" CHECK (
        ("status" = 'REQUESTED' AND "reviewed_at" IS NULL AND "reviewed_by_id" IS NULL)
        OR ("status" <> 'REQUESTED' AND "reviewed_at" IS NOT NULL AND "reviewed_by_id" IS NOT NULL)
    );

CREATE INDEX "payout_requests_status_submitted_at_idx" ON "payout_requests" ("status", "submitted_at");
