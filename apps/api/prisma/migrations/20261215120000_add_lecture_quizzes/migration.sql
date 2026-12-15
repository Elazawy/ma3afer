-- AlterEnum
ALTER TYPE "LectureItemType" ADD VALUE 'QUIZ';

-- CreateEnum
CREATE TYPE "QuizQuestionType" AS ENUM ('MCQ', 'TRUE_FALSE');

-- CreateTable
CREATE TABLE "quizzes" (
    "id" UUID NOT NULL,
    "lecture_item_id" UUID NOT NULL,
    "passing_score_percent" INTEGER NOT NULL DEFAULT 50,
    "time_limit_minutes" INTEGER,
    "shuffle_questions" BOOLEAN NOT NULL DEFAULT false,
    "shuffle_options" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quizzes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "quizzes_passing_score_percent_check" CHECK ("passing_score_percent" >= 1 AND "passing_score_percent" <= 100),
    CONSTRAINT "quizzes_time_limit_minutes_check" CHECK ("time_limit_minutes" IS NULL OR ("time_limit_minutes" >= 1 AND "time_limit_minutes" <= 300))
);

-- CreateTable
CREATE TABLE "quiz_questions" (
    "id" UUID NOT NULL,
    "quiz_id" UUID NOT NULL,
    "type" "QuizQuestionType" NOT NULL,
    "prompt" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quiz_questions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "quiz_questions_sort_order_check" CHECK ("sort_order" >= 1),
    CONSTRAINT "quiz_questions_prompt_non_empty_check" CHECK (char_length(btrim("prompt")) > 0)
);

-- CreateTable
CREATE TABLE "quiz_options" (
    "id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "is_correct" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quiz_options_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "quiz_options_sort_order_check" CHECK ("sort_order" >= 1),
    CONSTRAINT "quiz_options_text_non_empty_check" CHECK (char_length(btrim("text")) > 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "quizzes_lecture_item_id_key" ON "quizzes"("lecture_item_id");

-- CreateIndex
CREATE INDEX "quiz_questions_quiz_id_idx" ON "quiz_questions"("quiz_id");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_questions_quiz_id_sort_order_key" ON "quiz_questions"("quiz_id", "sort_order");

-- CreateIndex
CREATE INDEX "quiz_options_question_id_idx" ON "quiz_options"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_options_question_id_sort_order_key" ON "quiz_options"("question_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_options_one_correct_per_question_idx" ON "quiz_options"("question_id") WHERE "is_correct" = true;

-- AddForeignKey
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_lecture_item_id_fkey" FOREIGN KEY ("lecture_item_id") REFERENCES "lecture_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_options" ADD CONSTRAINT "quiz_options_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "quiz_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
