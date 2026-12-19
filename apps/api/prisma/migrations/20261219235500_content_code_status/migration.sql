-- A code can leave ACTIVE only once. Enforce the same inclusive Cairo date
-- even when a redemption and Teacher revocation contend for the same row.
CREATE FUNCTION check_content_code_status() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND (OLD.revoked_at IS NOT NULL OR OLD.redeemed_at IS NOT NULL) THEN
        RAISE EXCEPTION 'Content Code already consumed or revoked' USING ERRCODE = '23514';
    END IF;
    IF NEW.redeemed_at IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM content_code_batches b
        WHERE b.id = NEW.batch_id AND NEW.redeemed_at >= b.created_at
          AND (NEW.redeemed_at AT TIME ZONE 'Africa/Cairo')::date <= b.expires_on
    ) THEN
        RAISE EXCEPTION 'Content Code outside validity period' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_content_code_status
BEFORE INSERT OR UPDATE OF redeemed_at, revoked_at ON content_codes
FOR EACH ROW EXECUTE FUNCTION check_content_code_status();
