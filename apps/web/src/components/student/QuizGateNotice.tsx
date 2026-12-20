import Link from 'next/link';
import type { AppMessages } from '@/i18n';
import type { components } from '@/lib/api/generated/schema';

export function QuizGateNotice({
  gate,
  courseId,
  copy,
}: {
  gate: components['schemas']['QuizGateDto'];
  courseId: string;
  copy: AppMessages['study'];
}) {
  return (
    <div className="w-full space-y-2 py-4">
      <p role="alert" className="font-bold leading-loose wrap-anywhere">
        {gate.failed && (
          <span className="block text-accent">{copy.quiz.failed}</span>
        )}
        {copy.quiz.locked
          .replace('{percent}', String(gate.passingScorePercent))
          .replace('{title}', () => gate.title)}
        {gate.needsAccess && (
          <span className="block">{copy.quiz.needsAccess}</span>
        )}
      </p>
      <Link
        className="inline-flex min-h-11 items-center font-bold text-accent underline underline-offset-4"
        href={
          gate.needsAccess
            ? `/courses/${courseId}#lecture-${gate.lectureId}`
            : `/student/courses/${courseId}/lectures/${gate.lectureId}#item-${gate.itemId}`
        }
      >
        {gate.needsAccess ? copy.quiz.viewLecture : copy.quiz.returnToQuiz}
      </Link>
    </div>
  );
}
