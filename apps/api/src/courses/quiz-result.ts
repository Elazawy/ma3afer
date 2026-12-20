import type { Prisma, Quiz } from '../generated/prisma/client';
import type { QuizResultDto } from './quiz-attempts.dto';

export const resultSelect = {
  id: true,
  passingScorePercent: true,
  questionCount: true,
  correctCount: true,
  passed: true,
} satisfies Prisma.QuizAttemptSelect;

export function quizResult(
  attempt: Prisma.QuizAttemptGetPayload<{ select: typeof resultSelect }>,
): QuizResultDto {
  const { id, passingScorePercent, questionCount, correctCount, passed } =
    attempt;
  if (correctCount === null || passed === null)
    throw new Error('Incomplete Quiz Attempt');
  return {
    attemptId: id,
    passingScorePercent,
    questionCount,
    correctCount,
    passed,
  };
}

export function quizAvailable(
  quiz: Pick<Quiz, 'timeLimitMinutes' | 'shuffleOptions' | 'shuffleQuestions'>,
) {
  return (
    quiz.timeLimitMinutes === null &&
    !quiz.shuffleOptions &&
    !quiz.shuffleQuestions
  );
}
