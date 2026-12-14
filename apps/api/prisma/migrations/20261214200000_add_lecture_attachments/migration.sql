-- AlterEnum
ALTER TYPE "LectureItemType" ADD VALUE 'ATTACHMENT';

-- CreateEnum
CREATE TYPE "AttachmentStatus" AS ENUM ('UPLOADING', 'READY', 'FAILED');

-- CreateTable
CREATE TABLE "attachments" (
    "id" UUID NOT NULL,
    "lecture_item_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "status" "AttachmentStatus" NOT NULL DEFAULT 'UPLOADING',
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "failure_reason" TEXT,
    "retry_idempotency_key" TEXT,
    "uploaded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "attachments_file_size_bytes_check" CHECK ("file_size_bytes" > 0 AND "file_size_bytes" <= 52428800),
    CONSTRAINT "attachments_mime_type_check" CHECK ("mime_type" = 'application/pdf'),
    CONSTRAINT "attachments_ready_requires_uploaded_at_check" CHECK ("status" <> 'READY' OR "uploaded_at" IS NOT NULL)
);

-- CreateIndex
CREATE UNIQUE INDEX "attachments_lecture_item_id_key" ON "attachments"("lecture_item_id");

-- CreateIndex
CREATE INDEX "attachments_status_idx" ON "attachments"("status");

-- CreateIndex
CREATE INDEX "attachments_storage_key_idx" ON "attachments"("storage_key");

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_lecture_item_id_fkey" FOREIGN KEY ("lecture_item_id") REFERENCES "lecture_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
