-- Retain the old Entitlement and its Purchase or Content Code when a new
-- code replaces expired or revoked access. Only one grant can be current.
ALTER TABLE entitlements ADD COLUMN superseded_at TIMESTAMPTZ(3),
    ADD CONSTRAINT entitlements_supersede_inactive_only CHECK (
        superseded_at IS NULL OR revoked_at IS NOT NULL OR
        (expires_at IS NOT NULL AND expires_at <= superseded_at)
    );

CREATE UNIQUE INDEX entitlements_current_student_lecture_key
    ON entitlements(student_id, lecture_id) WHERE superseded_at IS NULL;
CREATE UNIQUE INDEX entitlements_current_student_package_key
    ON entitlements(student_id, package_id) WHERE superseded_at IS NULL;
DROP INDEX entitlements_student_id_lecture_id_key;
DROP INDEX entitlements_student_id_package_id_key;
