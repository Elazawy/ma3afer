-- AlterTable
ALTER TABLE "courses"
ADD COLUMN "submitted_at" TIMESTAMP(3),
ADD COLUMN "reviewed_at" TIMESTAMP(3),
ADD COLUMN "reviewed_by_id" UUID,
ADD COLUMN "rejection_reason" TEXT,
ADD COLUMN "admin_approved_at" TIMESTAMP(3),
ADD COLUMN "admin_approved_by_id" UUID,
ADD COLUMN "published_at" TIMESTAMP(3),
ADD COLUMN "unpublished_at" TIMESTAMP(3),
ADD COLUMN "unpublished_by_id" UUID,
ADD COLUMN "unpublished_by_role" "UserRole",
ADD COLUMN "unpublish_reason" TEXT;

-- AlterTable
ALTER TABLE "lectures"
ADD COLUMN "is_published" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "unpublished_at" TIMESTAMP(3),
ADD COLUMN "unpublished_by_id" UUID,
ADD COLUMN "unpublish_reason" TEXT;

-- CreateIndex
CREATE INDEX "courses_teacher_id_admin_approved_at_idx" ON "courses"("teacher_id", "admin_approved_at");

-- CreateIndex
CREATE INDEX "courses_status_submitted_at_idx" ON "courses"("status", "submitted_at");

-- CreateIndex
CREATE INDEX "courses_reviewed_by_id_idx" ON "courses"("reviewed_by_id");

-- CreateIndex
CREATE INDEX "courses_admin_approved_by_id_idx" ON "courses"("admin_approved_by_id");

-- CreateIndex
CREATE INDEX "courses_unpublished_by_id_idx" ON "courses"("unpublished_by_id");

-- CreateIndex
CREATE INDEX "lectures_section_id_is_published_sort_order_idx" ON "lectures"("section_id", "is_published", "sort_order");

-- CreateIndex
CREATE INDEX "lectures_unpublished_by_id_idx" ON "lectures"("unpublished_by_id");

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_admin_approved_by_id_fkey" FOREIGN KEY ("admin_approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_unpublished_by_id_fkey" FOREIGN KEY ("unpublished_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lectures" ADD CONSTRAINT "lectures_unpublished_by_id_fkey" FOREIGN KEY ("unpublished_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
