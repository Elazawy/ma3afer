'use client';

import { useState, type SubmitEvent } from 'react';
import { QuizRichText } from '@/components/quiz/QuizRichText';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { fetchCurrentSession } from '@/lib/api/auth';
import type { components, operations } from '@/lib/api/generated/schema';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
} from '@/lib/api/json-request';

type Attempt = components['schemas']['QuizAttemptDto'];
type Copy = AppMessages['study'];
const attemptsPath =
  '/student/courses/{courseId}/lectures/{lectureId}/items/{itemId}/quiz/attempts';

export function LectureQuizAttempt({
  path,
  item,
  copy,
  reload,
}: {
  path: operations['startQuizAttempt']['parameters']['path'];
  item: components['schemas']['StudyItemDto'];
  copy: Copy;
  reload: () => void;
}) {
  const quiz = copy.quiz;
  const [attempt, setAttempt] = useState<Attempt>();
  const [result, setResult] = useState(item.quizResult);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function run(action: () => Promise<number>) {
    setError(false);
    setPending(true);
    try {
      let status = await action();
      if (status === 401) {
        const session = await fetchCurrentSession();
        if (session.state === 'error') return setError(true);
        if (session.state === 'authenticated') status = await action();
      }
      if ([401, 403, 404, 409].includes(status)) reload();
      else if (status >= 400) setError(true);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  function start() {
    void run(async () => {
      const { data, response } = await buildBrowserApiClient().POST(
        attemptsPath,
        {
          params: { path },
          ...buildJsonRequestInit(),
        },
      );
      if (data) setAttempt(data);
      return response.status;
    });
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!attempt || pending) return;
    const form = new FormData(event.currentTarget);
    const answers = attempt.questions.map(({ id }) => ({
      questionId: id,
      optionId: String(form.get(id)),
    }));
    void run(async () => {
      const { data, response } = await buildBrowserApiClient().POST(
        `${attemptsPath}/{attemptId}/submit`,
        {
          params: { path: { ...path, attemptId: attempt.attemptId } },
          body: { answers },
          ...buildJsonRequestInit(),
        },
      );
      if (data) {
        setResult(data);
        setAttempt(undefined);
      }
      return response.status;
    });
  }

  const action = result ? quiz.retry : quiz.start;
  const threshold = attempt?.passingScorePercent ?? result?.passingScorePercent;
  return (
    <>
      {!item.quizAvailable && (
        <p className="w-full text-sm font-semibold text-muted">
          {quiz.unavailable}
        </p>
      )}
      {item.quizAvailable && !attempt && !result?.passed && (
        <Button
          size="sm"
          disabled={pending}
          onClick={start}
          aria-label={action + ' ' + item.title}
        >
          {pending ? copy.loading : action}
        </Button>
      )}
      {threshold !== undefined && (
        <div
          role="status"
          className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-muted"
        >
          {!attempt && result && (
            <>
              <strong className={result.passed ? 'text-accent' : 'text-ink'}>
                {result.passed ? quiz.passed : quiz.failed}
              </strong>
              <span>
                {quiz.score
                  .replace('{correct}', String(result.correctCount))
                  .replace('{total}', String(result.questionCount))}
              </span>
            </>
          )}
          <span>{quiz.passing.replace('{percent}', String(threshold))}</span>
        </div>
      )}
      {attempt && (
        <form
          aria-label={item.title}
          onSubmit={submit}
          className="w-full min-w-0 space-y-6"
        >
          {attempt.questions.map((question, index) => (
            <QuizQuestion
              key={question.id}
              question={question}
              number={index + 1}
              copy={quiz}
              disabled={pending}
            />
          ))}
          <Button type="submit" disabled={pending}>
            {pending ? quiz.pending : quiz.submit}
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="w-full text-sm font-semibold text-accent">
          {copy.error}
        </p>
      )}
    </>
  );
}

function QuizQuestion({
  question,
  number,
  copy,
  disabled,
}: {
  question: Attempt['questions'][number];
  number: number;
  copy: Copy['quiz'];
  disabled: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-3">
      <legend className="w-full space-y-2 font-bold wrap-anywhere">
        <span className="block text-xs text-muted">
          {number} · {question.type === 'MCQ' ? copy.mcq : copy.trueFalse}
        </span>
        <QuizRichText
          text={question.prompt}
          className="block overflow-x-auto leading-loose"
        />
      </legend>
      {question.imageUrl && (
        <QuizImage
          url={question.imageUrl}
          alt={copy.questionImage.replace('{number}', String(number))}
        />
      )}
      {question.options.map((option, index) => (
        <label
          key={option.id}
          className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-2 hover:bg-subtle has-checked:border-accent has-checked:bg-tint"
        >
          <input
            type="radio"
            required
            name={question.id}
            value={option.id}
            className="size-5 shrink-0 accent-accent"
          />
          <span className="min-w-0 space-y-2 text-sm font-semibold wrap-anywhere">
            {option.text && (
              <QuizRichText
                text={option.text}
                className="block overflow-x-auto leading-loose"
              />
            )}
            {option.imageUrl && (
              <QuizImage
                url={option.imageUrl}
                alt={copy.optionImage
                  .replace('{option}', String(index + 1))
                  .replace('{number}', String(number))}
              />
            )}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function QuizImage({ url, alt }: { url: string; alt: string }) {
  // Signed Bunny URLs use the uploaded image's natural dimensions.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      className="max-h-72 max-w-full rounded-lg object-contain"
    />
  );
}
