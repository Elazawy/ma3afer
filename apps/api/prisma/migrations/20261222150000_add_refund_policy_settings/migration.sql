-- Add Refund watch threshold setting (unconfigured / NULL by default),
-- an upper bound on Earning hold days, and the REFUNDED PurchaseStatus value.
ALTER TYPE "PurchaseStatus" ADD VALUE 'REFUNDED';

ALTER TABLE "platform_settings"
    ADD COLUMN "refund_watch_threshold_percent" INTEGER
    CHECK (
        "refund_watch_threshold_percent" IS NULL
        OR ("refund_watch_threshold_percent" BETWEEN 1 AND 100)
    );

ALTER TABLE "platform_settings"
    ADD CONSTRAINT "earning_hold_days_upper_bound"
    CHECK ("earning_hold_days" <= 365);
