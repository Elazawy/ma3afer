'use client';

import { useEffect, useEffectEvent, useState, type SubmitEvent } from 'react';
import Link from 'next/link';
import { QuizGateNotice } from './QuizGateNotice';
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
  const [attempt, setAttempt] = useState<Attempt & { deadline?: number }>();
  const [result, setResult] = useState(item.quizResult);
  const [timedOut, setTimedOut] = useState(item.quizTimedOut);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  function timeout() {
    setAttempt(undefined);
    setTimedOut(true);
    setError(false);
  }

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
      if (status === 410) return timeout();
      if ([401, 403, 404, 409].includes(status)) reload();
      else if (status >= 400) setError(true);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  const resumeAttemptId = timedOut || result ? undefined : item.activeAttemptId;
  function start() {
    void run(async () => {
      // Count request time conservatively. A delayed response must not
      // give the form more time than the server will accept.
      const requestedAt = performance.now();
      const { data, response } = await buildBrowserApiClient().POST(
        attemptsPath,
        {
          params: { path, query: { resumeAttemptId } },
          ...buildJsonRequestInit(),
        },
      );
      if (data) {
        setResult(undefined);
        setTimedOut(false);
        const deadline =
          data.remainingMs === undefined
            ? undefined
            : requestedAt + data.remainingMs;
        if (deadline !== undefined && deadline <= performance.now()) return 410;
        setAttempt({ ...data, deadline });
      }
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
        setTimedOut(false);
        setResult(data);
        setAttempt(undefined);
      }
      return response.status;
    });
  }

  const action =
    result || timedOut
      ? quiz.retry
      : resumeAttemptId
        ? quiz.resume
        : quiz.start;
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
      {item.unlocksLectureId &&
        item.passingScorePercent !== undefined &&
        (result?.passed && item.remainingGate ? (
          <QuizGateNotice
            gate={item.remainingGate}
            courseId={path.courseId}
            copy={copy}
          />
        ) : result?.passed ? (
          <Link
            href={`/student/courses/${path.courseId}/lectures/${item.unlocksLectureId}`}
            className="inline-flex min-h-11 items-center text-sm font-bold text-accent underline underline-offset-4"
          >
            {quiz.next}
          </Link>
        ) : (
          <p className="w-full text-sm font-semibold leading-loose text-muted">
            {quiz.unlock.replace('{percent}', String(item.passingScorePercent))}
          </p>
        ))}
      {timedOut && (
        <p role="status" className="w-full text-sm font-semibold text-accent">
          {quiz.timeout}
        </p>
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
          {attempt.deadline !== undefined && (
            <QuizTimer
              deadline={attempt.deadline}
              label={quiz.remaining}
              onTimeout={timeout}
            />
          )}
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

function QuizTimer({
  deadline,
  label,
  onTimeout,
}: {
  deadline: number;
  label: string;
  onTimeout: () => void;
}) {
  const [seconds, setSeconds] = useState(() =>
    Math.ceil((deadline - performance.now()) / 1000),
  );
  const expire = useEffectEvent(onTimeout);
  useEffect(() => {
    let timer: number;
    function tick() {
      window.clearTimeout(timer);
      const left = deadline - performance.now();
      if (left <= 0) return expire();
      setSeconds(Math.ceil(left / 1000));
      timer = window.setTimeout(tick, left % 1000 || 1000);
    }
    tick();
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [deadline]);
  const time = [Math.floor(seconds / 60), seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
  return (
    <p
      role="timer"
      className="sticky top-2 z-10 w-fit rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-bold tabular-nums"
    >
      {label} <bdi dir="ltr">{time}</bdi>
    </p>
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
