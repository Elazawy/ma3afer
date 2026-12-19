CREATE TABLE "recharge_code_batches" (
    "id" UUID PRIMARY KEY,
    "value_piasters" INTEGER NOT NULL CHECK ("value_piasters" > 0),
    "expires_on" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "teacher_id" UUID REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "recharge_codes" (
    "code" TEXT PRIMARY KEY,
    "revoked_at" TIMESTAMP(3),
    "redeemed_at" TIMESTAMP(3),
    CHECK ("revoked_at" IS NULL OR "redeemed_at" IS NULL),
    "batch_id" UUID NOT NULL REFERENCES "recharge_code_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "recharge_codes_batch_id_idx" ON "recharge_codes"("batch_id");
