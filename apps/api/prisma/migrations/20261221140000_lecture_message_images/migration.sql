CREATE TABLE "lecture_message_images" (
    "id" UUID NOT NULL PRIMARY KEY,
    "lecture_id" UUID NOT NULL REFERENCES "lectures"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "uploader_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "question_id" UUID REFERENCES "lecture_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "is_answer" BOOLEAN NOT NULL,
    "sort_order" INTEGER,
    "storage_key" TEXT NOT NULL UNIQUE,
    "mime_type" TEXT NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    CHECK ("question_id" IS NOT NULL OR ("sort_order" IS NULL AND NOT "is_answer")),
    CHECK ("sort_order" IS NULL OR "sort_order" > 0)
);

CREATE UNIQUE INDEX "lecture_message_images_question_id_is_answer_sort_order_key" ON "lecture_message_images"("question_id", "is_answer", "sort_order");
CREATE INDEX "lecture_message_images_lecture_id_idx" ON "lecture_message_images"("lecture_id");
CREATE INDEX "lecture_message_images_uploader_id_idx" ON "lecture_message_images"("uploader_id");
CREATE INDEX "lecture_message_images_sort_order_expires_at_idx" ON "lecture_message_images"("sort_order", "expires_at");
