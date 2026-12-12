-- CreateEnum
CREATE TYPE "TeacherApplicationStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "teacher_applications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "TeacherApplicationStatus" NOT NULL DEFAULT 'DRAFT',
    "phone" TEXT,
    "years_of_experience" INTEGER,
    "sample_video_url" TEXT,
    "national_id_storage_key" TEXT,
    "national_id_file_name" TEXT,
    "national_id_mime_type" TEXT,
    "national_id_size_bytes" INTEGER,
    "national_id_uploaded_at" TIMESTAMP(3),
    "submitted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teacher_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_application_selections" (
    "application_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "grade_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teacher_application_selections_pkey" PRIMARY KEY ("application_id","subject_id","grade_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "teacher_applications_user_id_key" ON "teacher_applications"("user_id");

-- CreateIndex
CREATE INDEX "teacher_applications_status_submitted_at_idx" ON "teacher_applications"("status", "submitted_at");

-- CreateIndex
CREATE INDEX "teacher_application_selections_subject_id_grade_id_idx" ON "teacher_application_selections"("subject_id", "grade_id");

-- AddForeignKey
ALTER TABLE "teacher_applications" ADD CONSTRAINT "teacher_applications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_application_selections" ADD CONSTRAINT "teacher_application_selections_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "teacher_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_application_selections" ADD CONSTRAINT "teacher_application_selections_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_application_selections" ADD CONSTRAINT "teacher_application_selections_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "grades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
