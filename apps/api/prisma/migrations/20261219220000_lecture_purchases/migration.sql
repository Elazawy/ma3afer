-- CreateEnum
CREATE TYPE "PurchaseStatus" AS ENUM ('COMPLETED');

-- AlterTable
ALTER TABLE "platform_settings" ADD COLUMN "commission_rate_bps" INTEGER NOT NULL DEFAULT 1000
    CHECK ("commission_rate_bps" BETWEEN 0 AND 10000);
ALTER TABLE "teacher_profiles" ADD COLUMN "commission_rate_bps" INTEGER
    CHECK ("commission_rate_bps" BETWEEN 0 AND 10000);

-- CreateTable
CREATE TABLE "entitlements" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "lecture_id" UUID NOT NULL,

    CONSTRAINT "entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchases" (
    "id" UUID NOT NULL,
    "status" "PurchaseStatus" NOT NULL DEFAULT 'COMPLETED',
    "teacher_id" UUID NOT NULL,
    "entitlement_id" UUID NOT NULL,
    "transaction_id" UUID NOT NULL,
    "price_piasters" INTEGER NOT NULL,
    "commission_rate_bps" INTEGER NOT NULL,
    "commission_piasters" INTEGER NOT NULL,
    "earning_piasters" INTEGER NOT NULL,

    CONSTRAINT "purchase_amounts" CHECK (
        price_piasters > 0 AND commission_rate_bps BETWEEN 0 AND 10000
        AND commission_piasters >= 0 AND earning_piasters >= 0
        AND commission_piasters + earning_piasters = price_piasters
    ),
    CONSTRAINT "purchases_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "entitlements_lecture_id_idx" ON "entitlements"("lecture_id");

-- CreateIndex
CREATE UNIQUE INDEX "entitlements_student_id_lecture_id_key" ON "entitlements"("student_id", "lecture_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchases_entitlement_id_key" ON "purchases"("entitlement_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchases_transaction_id_key" ON "purchases"("transaction_id");

-- CreateIndex
CREATE INDEX "purchases_teacher_id_idx" ON "purchases"("teacher_id");

-- AddForeignKey
ALTER TABLE "entitlements" ADD CONSTRAINT "entitlements_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entitlements" ADD CONSTRAINT "entitlements_lecture_id_fkey" FOREIGN KEY ("lecture_id") REFERENCES "lectures"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_entitlement_id_fkey" FOREIGN KEY ("entitlement_id") REFERENCES "entitlements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "ledger_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

