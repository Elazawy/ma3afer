-- CreateEnum
CREATE TYPE "QuizImageStatus" AS ENUM ('UPLOADING', 'READY', 'FAILED');

-- CreateTable
CREATE TABLE "quiz_images" (
    "id" UUID NOT NULL,
    "lecture_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "upload_attempt_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "checksum_sha256" TEXT NOT NULL,
    "status" "QuizImageStatus" NOT NULL DEFAULT 'UPLOADING',
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "failure_reason" TEXT,
    "idempotency_key" TEXT,
    "uploaded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quiz_images_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "quiz_images_file_size_bytes_check" CHECK ("file_size_bytes" > 0 AND "file_size_bytes" <= 5242880),
    CONSTRAINT "quiz_images_mime_type_check" CHECK ("mime_type" IN ('image/jpeg', 'image/png', 'image/webp')),
    CONSTRAINT "quiz_images_ready_requires_uploaded_at_check" CHECK ("status" <> 'READY' OR "uploaded_at" IS NOT NULL)
);

-- AlterTable
ALTER TABLE "quiz_questions" ADD COLUMN "image_id" UUID;

-- AlterTable
ALTER TABLE "quiz_options" ADD COLUMN "image_id" UUID;
ALTER TABLE "quiz_options" DROP CONSTRAINT "quiz_options_text_non_empty_check";
ALTER TABLE "quiz_options" ADD CONSTRAINT "quiz_options_content_check" CHECK (char_length(btrim("text")) > 0 OR "image_id" IS NOT NULL);

-- CreateIndex
CREATE UNIQUE INDEX "quiz_images_storage_key_key" ON "quiz_images"("storage_key");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_images_lecture_id_idempotency_key_key" ON "quiz_images"("lecture_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "quiz_images_lecture_id_status_idx" ON "quiz_images"("lecture_id", "status");

-- CreateIndex
CREATE INDEX "quiz_questions_image_id_idx" ON "quiz_questions"("image_id");

-- CreateIndex
CREATE INDEX "quiz_options_image_id_idx" ON "quiz_options"("image_id");

-- AddForeignKey
ALTER TABLE "quiz_images" ADD CONSTRAINT "quiz_images_lecture_id_fkey" FOREIGN KEY ("lecture_id") REFERENCES "lectures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_image_id_fkey" FOREIGN KEY ("image_id") REFERENCES "quiz_images"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_options" ADD CONSTRAINT "quiz_options_image_id_fkey" FOREIGN KEY ("image_id") REFERENCES "quiz_images"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
