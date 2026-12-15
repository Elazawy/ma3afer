-- Defer QuizImage foreign keys on QuizQuestion and QuizOption to transaction commit
-- so cascading Lecture deletions across both lecture_items and quiz_images succeed cleanly
-- while direct deletion of a referenced QuizImage still fails at commit.
ALTER TABLE "quiz_questions"
  DROP CONSTRAINT "quiz_questions_image_id_fkey",
  ADD CONSTRAINT "quiz_questions_image_id_fkey"
    FOREIGN KEY ("image_id") REFERENCES "quiz_images"("id")
    ON DELETE NO ACTION ON UPDATE CASCADE
    DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "quiz_options"
  DROP CONSTRAINT "quiz_options_image_id_fkey",
  ADD CONSTRAINT "quiz_options_image_id_fkey"
    FOREIGN KEY ("image_id") REFERENCES "quiz_images"("id")
    ON DELETE NO ACTION ON UPDATE CASCADE
    DEFERRABLE INITIALLY DEFERRED;
