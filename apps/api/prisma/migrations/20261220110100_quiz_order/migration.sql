ALTER TABLE "quiz_attempts"
    ADD COLUMN "question_order" UUID[] NOT NULL DEFAULT '{}',
    ADD COLUMN "option_order" UUID[] NOT NULL DEFAULT '{}';
