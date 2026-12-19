-- CreateEnum
CREATE TYPE "TopUpMethod" AS ENUM ('CARD', 'MOBILE_WALLET', 'KIOSK');

-- CreateEnum
CREATE TYPE "TopUpStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED');

-- CreateTable
CREATE TABLE "top_ups" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "method" "TopUpMethod" NOT NULL,
    "amount_piasters" INTEGER NOT NULL,
    "status" "TopUpStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "checkout_url" TEXT,
    "paymob_order_id" TEXT NOT NULL,
    "integration_id" INTEGER NOT NULL,
    "paymob_transaction_id" TEXT,
    "transaction_id" UUID,

    CONSTRAINT "top_ups_positive_amount" CHECK ("amount_piasters" > 0),
    CONSTRAINT "top_ups_receipt" CHECK (("status" = 'PAID') = ("transaction_id" IS NOT NULL)
        AND ("status" <> 'PAID' OR "paymob_transaction_id" IS NOT NULL)),
    CONSTRAINT "top_ups_checkout" CHECK (("status" = 'PENDING') = ("checkout_url" IS NOT NULL)),
    CONSTRAINT "top_ups_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "top_ups_paymob_order_id_key" ON "top_ups"("paymob_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "top_ups_paymob_transaction_id_key" ON "top_ups"("paymob_transaction_id");

-- CreateIndex
CREATE UNIQUE INDEX "top_ups_transaction_id_key" ON "top_ups"("transaction_id");

-- CreateIndex
CREATE INDEX "top_ups_user_id_created_at_idx" ON "top_ups"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "top_ups" ADD CONSTRAINT "top_ups_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "top_ups" ADD CONSTRAINT "top_ups_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "ledger_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

