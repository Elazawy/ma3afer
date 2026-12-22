-- Existing applications start at zero. Each subsequent submission gets a new number.
ALTER TABLE "teacher_applications" ADD COLUMN "submission_number" INTEGER NOT NULL DEFAULT 0;
