-- Unversioned review requests refer to submission 1. Reserve it for any
-- application already submitted, including a rejection reopened as a draft.
UPDATE "teacher_applications"
SET "submission_number" = 1
WHERE "submission_number" = 0
  AND ("status" <> 'DRAFT' OR "reviewed_at" IS NOT NULL);
