CREATE TABLE "lecture_questions" (
    "id" UUID NOT NULL PRIMARY KEY,
    "lecture_id" UUID NOT NULL REFERENCES "lectures"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "student_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "text" TEXT NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "lecture_questions_lecture_id_created_at_idx" ON "lecture_questions"("lecture_id", "created_at");
CREATE INDEX "lecture_questions_student_id_idx" ON "lecture_questions"("student_id");

CREATE TABLE "lecture_answers" (
    "question_id" UUID NOT NULL PRIMARY KEY REFERENCES "lecture_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "teacher_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "lecture_answers_teacher_id_idx" ON "lecture_answers"("teacher_id");
