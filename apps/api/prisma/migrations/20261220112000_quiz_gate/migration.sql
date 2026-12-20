ALTER TABLE "quizzes" ADD COLUMN "gate_lecture_id" UUID
    REFERENCES "lectures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "quizzes_gate_lecture_id_key" ON "quizzes"("gate_lecture_id");
