ALTER TABLE "quiz_attempts"
    ADD COLUMN "deadline" TIMESTAMP(3),
    ADD COLUMN "timed_out" BOOLEAN NOT NULL DEFAULT false,
    ADD CONSTRAINT "timeout_ungraded" CHECK (NOT "timed_out" OR ("deadline" IS NOT NULL AND "submitted_at" IS NULL));

DROP INDEX "quiz_attempts_open";
CREATE UNIQUE INDEX "quiz_attempts_open" ON "quiz_attempts"("quiz_id","student_id")
    WHERE "submitted_at" IS NULL AND NOT "timed_out";
