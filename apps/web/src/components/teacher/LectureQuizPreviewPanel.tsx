'use client';

import { useState } from 'react';
import type { LectureQuizDetail } from '@ma3afer/shared';
import { CheckCircle2, Clock, Eye, EyeOff, X } from 'lucide-react';
import { QuizRichText } from '@/components/quiz/QuizRichText';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { QuizOutlineCopy } from './lecture-quiz-helpers';

interface LectureQuizPreviewPanelProps {
  title: string;
  quiz: LectureQuizDetail;
  copy: QuizOutlineCopy;
  onClose: () => void;
}

export function LectureQuizPreviewPanel({
  title,
  quiz,
  copy,
  onClose,
}: LectureQuizPreviewPanelProps): React.JSX.Element {
  const [showAnswerKeys, setShowAnswerKeys] = useState(true);

  return (
    <section
      dir="rtl"
      aria-label={`${copy.previewHeading}: ${title}`}
      className="mt-3 space-y-3 rounded-xl border border-line bg-subtle p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-sm font-extrabold text-ink">{title}</span>
          <Badge variant="ink">{copy.previewRtlBadge}</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowAnswerKeys((prev) => !prev)}
          >
            {showAnswerKeys ? (
              <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {showAnswerKeys ? copy.hideAnswerKeysCta : copy.showAnswerKeysCta}
            </span>
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onClose}>
            <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.closePreviewCta}</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
        <Badge variant="default">
          <span>
            <bdi dir="ltr" className="tabular-nums font-mono">
              {quiz.questionCount}
            </bdi>{' '}
            {quiz.questionCount === 1
              ? copy.singleQuestionUnit
              : copy.pluralQuestionsUnit}
          </span>
        </Badge>
        <Badge variant="default">
          <span>
            {copy.passingScoreLabel}:{' '}
            <bdi dir="ltr" className="tabular-nums font-mono">
              {quiz.passingScorePercent}%
            </bdi>
          </span>
        </Badge>
        <Badge variant="default">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          {quiz.timeLimitMinutes === null ? (
            <span>{copy.noTimeLimitLabel}</span>
          ) : (
            <span>
              <bdi dir="ltr" className="tabular-nums font-mono">
                {quiz.timeLimitMinutes}
              </bdi>{' '}
              {copy.minutesUnit}
            </span>
          )}
        </Badge>
        <Badge variant={quiz.shuffleQuestions ? 'accent' : 'default'}>
          {copy.shuffleQuestionsBadge}:{' '}
          {quiz.shuffleQuestions ? copy.enabledLabel : copy.disabledLabel}
        </Badge>
        <Badge variant={quiz.shuffleOptions ? 'accent' : 'default'}>
          {copy.shuffleOptionsBadge}:{' '}
          {quiz.shuffleOptions ? copy.enabledLabel : copy.disabledLabel}
        </Badge>
      </div>

      <ol className="space-y-3">
        {quiz.questions.map((question, qIndex) => (
          <li
            key={question.id}
            data-question-id={question.id}
            className="space-y-2.5 rounded-xl border border-line bg-canvas p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-muted">
                {copy.questionNumberPrefix}{' '}
                <bdi dir="ltr" className="tabular-nums font-mono">
                  {qIndex + 1}
                </bdi>
              </span>
              <Badge variant="default">
                {copy.questionTypes[question.type]}
              </Badge>
            </div>

            <div className="text-sm font-bold text-ink">
              <QuizRichText text={question.prompt} />
            </div>

            {question.image ? (
              <figure className="overflow-hidden rounded-xl border border-line bg-subtle p-2">
                {/* Signed short-lived Bunny CDN URL with natural image dimensions */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={question.image.url}
                  alt={`${copy.questionImageAltPrefix} ${qIndex + 1}`}
                  className="max-h-72 w-auto max-w-full rounded-xl object-contain"
                />
              </figure>
            ) : null}

            <ul className="space-y-1.5">
              {question.options.map((option, oIndex) => {
                const isHighlighted = showAnswerKeys && option.isCorrect;
                const letter =
                  question.type === 'MCQ'
                    ? (copy.optionLetters[oIndex] ?? String(oIndex + 1))
                    : null;

                return (
                  <li
                    key={option.id}
                    data-option-id={option.id}
                    data-correct={option.isCorrect ? 'true' : 'false'}
                    className={
                      isHighlighted
                        ? 'flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent bg-tint px-3 py-2 text-xs font-extrabold text-accent'
                        : 'flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-subtle px-3 py-2 text-xs font-semibold text-ink'
                    }
                  >
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <div className="flex min-w-0 items-center gap-2">
                        {letter ? (
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-xs font-extrabold text-ink">
                            {letter}
                          </span>
                        ) : null}
                        {option.text.trim().length > 0 ? (
                          <QuizRichText
                            text={option.text}
                            className="wrap-anywhere"
                          />
                        ) : null}
                      </div>

                      {option.image ? (
                        /* Signed short-lived Bunny CDN URL with natural image dimensions */
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={option.image.url}
                          alt={`${copy.optionImageAltPrefix} ${oIndex + 1} - ${copy.questionNumberPrefix} ${qIndex + 1}`}
                          className="max-h-40 w-auto max-w-full rounded-xl border border-line bg-canvas object-contain p-1"
                        />
                      ) : null}
                    </div>

                    {isHighlighted ? (
                      <Badge variant="accent">
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{copy.correctAnswerBadge}</span>
                      </Badge>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
