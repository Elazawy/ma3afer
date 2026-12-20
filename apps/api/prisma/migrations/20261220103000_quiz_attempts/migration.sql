CREATE TABLE "quiz_attempts" (
    "id" UUID NOT NULL PRIMARY KEY,
    "student_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "quiz_id" UUID NOT NULL REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "number" INTEGER NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL,
    "submitted_at" TIMESTAMP(3),
    "answers" JSONB,
    "passing_score_percent" INTEGER NOT NULL CHECK ("passing_score_percent" BETWEEN 1 AND 100),
    "question_count" INTEGER NOT NULL CHECK ("question_count" > 0),
    "correct_count" INTEGER CHECK ("correct_count" BETWEEN 0 AND "question_count"),
    "passed" BOOLEAN,
    CHECK (
        ("submitted_at" IS NULL AND "answers" IS NULL AND "correct_count" IS NULL AND "passed" IS NULL)
        OR
        ("submitted_at" IS NOT NULL AND "answers" IS NOT NULL AND "correct_count" IS NOT NULL AND "passed" IS NOT NULL)
    )
);

CREATE UNIQUE INDEX "quiz_attempts_quiz_id_student_id_number_key" ON "quiz_attempts"("quiz_id", "student_id", "number");
CREATE UNIQUE INDEX "quiz_attempts_open" ON "quiz_attempts"("quiz_id", "student_id") WHERE "submitted_at" IS NULL;
CREATE INDEX "quiz_attempts_student_id_idx" ON "quiz_attempts"("student_id");
