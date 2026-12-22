ALTER TABLE lectures ADD COLUMN has_been_public BOOLEAN NOT NULL DEFAULT false;

-- Approval (or submission for automatic publication) is the first release.
-- published_at alone can be a later republication. A Lecture hidden before
-- release or cloned hidden without a moderation timestamp is still new.
UPDATE lectures AS l SET has_been_public = true
FROM sections AS s JOIN courses AS c ON c.id = s.course_id
WHERE l.section_id = s.id
  AND c.status IN ('PUBLISHED', 'UNPUBLISHED')
  AND (l.is_published OR l.unpublished_at >= COALESCE(
    c.admin_approved_at, c.submitted_at, c.published_at, '-infinity'::timestamp
  ));
