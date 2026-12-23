CREATE TABLE "phone_reviews" (
    "claim_id" UUID PRIMARY KEY,
    "admin_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "claimant_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "holder_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "phone" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "replacement_phone" TEXT,
    "reviewed_at" TIMESTAMPTZ(3) NOT NULL
);
