-- CreateEnum
CREATE TYPE "LectureItemType" AS ENUM ('VIDEO');

-- CreateEnum
CREATE TYPE "VideoStatus" AS ENUM ('UPLOADING', 'PROCESSING', 'READY', 'FAILED');

-- CreateTable
CREATE TABLE "lecture_items" (
    "id" UUID NOT NULL,
    "lecture_id" UUID NOT NULL,
    "type" "LectureItemType" NOT NULL,
    "title" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lecture_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "lecture_items_sort_order_check" CHECK ("sort_order" >= 1)
);

-- CreateTable
CREATE TABLE "videos" (
    "id" UUID NOT NULL,
    "lecture_item_id" UUID NOT NULL,
    "bunny_library_id" TEXT NOT NULL,
    "bunny_video_id" TEXT NOT NULL,
    "status" "VideoStatus" NOT NULL DEFAULT 'UPLOADING',
    "drm_ready" BOOLEAN NOT NULL DEFAULT false,
    "encode_progress" INTEGER NOT NULL DEFAULT 0,
    "duration_seconds" INTEGER,
    "file_name" TEXT,
    "mime_type" TEXT,
    "file_size_bytes" BIGINT,
    "failure_reason" TEXT,
    "retry_idempotency_key" TEXT,
    "uploaded_at" TIMESTAMP(3),
    "ready_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "videos_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "videos_encode_progress_check" CHECK ("encode_progress" >= 0 AND "encode_progress" <= 100),
    CONSTRAINT "videos_duration_seconds_check" CHECK ("duration_seconds" IS NULL OR "duration_seconds" >= 0),
    CONSTRAINT "videos_file_size_bytes_check" CHECK ("file_size_bytes" IS NULL OR "file_size_bytes" > 0),
    CONSTRAINT "videos_ready_requires_drm_check" CHECK ("status" <> 'READY' OR "drm_ready" = true)
);

-- CreateIndex
CREATE UNIQUE INDEX "lecture_items_lecture_id_sort_order_key" ON "lecture_items"("lecture_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "lecture_items_lecture_id_idempotency_key_key" ON "lecture_items"("lecture_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "videos_lecture_item_id_key" ON "videos"("lecture_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "videos_bunny_video_id_key" ON "videos"("bunny_video_id");

-- CreateIndex
CREATE INDEX "videos_status_idx" ON "videos"("status");

-- AddForeignKey
ALTER TABLE "lecture_items" ADD CONSTRAINT "lecture_items_lecture_id_fkey" FOREIGN KEY ("lecture_id") REFERENCES "lectures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "videos" ADD CONSTRAINT "videos_lecture_item_id_fkey" FOREIGN KEY ("lecture_item_id") REFERENCES "lecture_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
