-- The July Academic Year cycle ends after June 30 in Cairo. Use local
-- calendar days so summer time and changes in the UTC offset are respected.
ALTER TABLE platform_settings
    ADD COLUMN max_early_expiry_days INTEGER NOT NULL DEFAULT 365 CHECK (max_early_expiry_days BETWEEN 0 AND 3650),
    ADD COLUMN max_late_expiry_days INTEGER NOT NULL DEFAULT 0 CHECK (max_late_expiry_days BETWEEN 0 AND 3650);

ALTER TABLE lectures ADD COLUMN access_end_offset_days INTEGER NOT NULL DEFAULT 0,
    ADD CONSTRAINT free_preview_has_no_expiry_override CHECK (NOT is_free OR access_end_offset_days = 0);
ALTER TABLE packages ADD COLUMN access_end_offset_days INTEGER NOT NULL DEFAULT 0;

CREATE FUNCTION access_expiry(academic_year TEXT, day_offset INTEGER)
RETURNS TIMESTAMPTZ LANGUAGE SQL STABLE STRICT AS $$
    SELECT (make_date(right(academic_year, 4)::int, 7, 1) + day_offset)::timestamp
           AT TIME ZONE 'Africa/Cairo'
$$;

-- Existing grants with explicit deadlines retain their original terms.
UPDATE entitlements e SET expires_at = access_expiry(c.academic_year, 0)
FROM lectures l JOIN sections s ON s.id = l.section_id JOIN courses c ON c.id = s.course_id
WHERE e.lecture_id = l.id AND e.expires_at IS NULL;
UPDATE entitlements e SET expires_at = access_expiry(c.academic_year, 0)
FROM packages p JOIN courses c ON c.id = p.course_id
WHERE e.package_id = p.id AND e.expires_at IS NULL;
ALTER TABLE entitlements ALTER COLUMN expires_at SET NOT NULL;
