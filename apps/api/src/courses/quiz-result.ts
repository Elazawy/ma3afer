import type { Prisma } from '../generated/prisma/client';
import type { QuizResultDto } from './quiz-attempts.dto';

export const resultSelect = {
  id: true,
  deadline: true,
  timedOut: true,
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

export function quizTimedOut(
  attempt: { passed: boolean | null; deadline: Date | null; timedOut: boolean },
  now: Date,
) {
  return (
    attempt.timedOut ||
    (attempt.passed === null &&
      attempt.deadline !== null &&
      attempt.deadline <= now)
  );
}
