-- AlterTable
ALTER TABLE "teacher_applications" ADD COLUMN "phone_verified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "phone_verified_at" TIMESTAMP(3),
ADD COLUMN "reviewed_at" TIMESTAMP(3),
ADD COLUMN "reviewed_by_id" UUID,
ADD COLUMN "rejection_reason" TEXT;

-- CreateTable
CREATE TABLE "teaching_permissions" (
    "id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "grade_id" UUID NOT NULL,
    "granted_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teaching_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "teacher_applications_reviewed_by_id_idx" ON "teacher_applications"("reviewed_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "teaching_permissions_teacher_id_subject_id_grade_id_key" ON "teaching_permissions"("teacher_id", "subject_id", "grade_id");

-- CreateIndex
CREATE INDEX "teaching_permissions_teacher_id_idx" ON "teaching_permissions"("teacher_id");

-- CreateIndex
CREATE INDEX "teaching_permissions_subject_id_grade_id_idx" ON "teaching_permissions"("subject_id", "grade_id");

-- AddForeignKey
ALTER TABLE "teacher_applications" ADD CONSTRAINT "teacher_applications_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teaching_permissions" ADD CONSTRAINT "teaching_permissions_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teaching_permissions" ADD CONSTRAINT "teaching_permissions_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teaching_permissions" ADD CONSTRAINT "teaching_permissions_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teaching_permissions" ADD CONSTRAINT "teaching_permissions_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "grades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
