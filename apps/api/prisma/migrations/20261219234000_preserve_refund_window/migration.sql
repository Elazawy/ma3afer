-- Refunds reverse pending Earnings during the first three days (ADR-0003).
ALTER TABLE platform_settings
    DROP CONSTRAINT platform_settings_earning_hold_days_check,
    ADD CONSTRAINT earning_hold_covers_refund_window CHECK (earning_hold_days >= 3);
