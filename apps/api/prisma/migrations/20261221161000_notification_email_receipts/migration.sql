ALTER TABLE notifications
    ADD COLUMN email_retry_until TIMESTAMPTZ(3),
    ADD COLUMN email_provider_id TEXT;
