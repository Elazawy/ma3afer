-- Existing READY files can still be opened. Unbound uploads must retry with a checksum.
ALTER TABLE "attachments"
    ADD COLUMN "upload_attempt_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    ADD COLUMN "checksum_sha256" TEXT;

UPDATE "attachments"
SET "status" = 'FAILED', "failure_reason" = 'ATTACHMENT_UPLOAD_FAILED'
WHERE "status" = 'UPLOADING';
