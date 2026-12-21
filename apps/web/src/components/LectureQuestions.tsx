'use client';

import { MAX_LECTURE_MESSAGE_LENGTH } from '@ma3afer/shared';
import { useEffect, useEffectEvent, useState } from 'react';
import { EyeOff, RefreshCw, Send } from 'lucide-react';
import type { AppMessages } from '@/i18n';
import type { components } from '@/lib/api/generated/schema';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
} from '@/lib/api/json-request';
import { Button } from './ui/button';

type Copy = AppMessages['lectureQuestions'];
type Question =
  | components['schemas']['LectureQuestionDto']
  | components['schemas']['TeacherLectureQuestionDto'];
type Props = {
  courseId: string;
  lectureId: string;
  copy: Copy;
  apiBaseUrl?: string;
} & ({ teacher: true } | { teacher: false; reload: () => void });

const studentPath =
  '/student/courses/{courseId}/lectures/{lectureId}/questions';
const teacherPath =
  '/teacher/courses/{courseId}/lectures/{lectureId}/questions';

function accessDenied(status: number) {
  return status === 401 || status === 403 || status === 404;
}

function MessageForm({
  copy,
  answering,
  busy,
  submit,
}: {
  copy: Copy;
  answering: boolean;
  busy: boolean;
  submit: (text: string) => Promise<boolean>;
}) {
  const [text, setText] = useState('');
  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!busy && text.trim() && (await submit(text.trim()))) setText('');
      }}
    >
      <label className="block text-sm font-bold">
        {answering ? copy.answer : copy.question}
        <textarea
          rows={2}
          required
          maxLength={MAX_LECTURE_MESSAGE_LENGTH}
          disabled={busy}
          placeholder={answering ? undefined : copy.placeholder}
          className="studio-field mt-2 block resize-y leading-loose"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!answering && (
          <p className="text-sm leading-loose text-muted">{copy.hint}</p>
        )}
        <Button type="submit" size="sm" disabled={busy || !text.trim()}>
          <Send className="size-4 rtl:-scale-x-100" aria-hidden />
          {answering ? copy.reply : copy.post}
        </Button>
      </div>
    </form>
  );
}

function HideQuestion({
  copy,
  busy,
  hide,
}: {
  copy: Copy;
  busy: boolean;
  hide: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming)
    return (
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => setConfirming(true)}
      >
        <EyeOff aria-hidden className="size-4" />
        {copy.hide}
      </Button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-tint p-3">
      <p className="w-full text-sm font-semibold leading-loose text-accent">
        {copy.warning}
      </p>
      <Button size="sm" disabled={busy} onClick={hide}>
        {copy.confirm}
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => setConfirming(false)}
      >
        {copy.cancel}
      </Button>
    </div>
  );
}

export function LectureQuestions(props: Props) {
  const { copy, courseId, lectureId, apiBaseUrl, teacher } = props;
  const [questions, setQuestions] = useState<Question[]>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<{ id?: string; message: string }>();
  const [revision, setRevision] = useState(0);
  const busy = loading || saving;

  const accessLost = useEffectEvent(() => {
    if (!props.teacher) props.reload();
  });
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, response } = await buildBrowserApiClient({
          baseUrl: apiBaseUrl,
        }).GET(teacher ? teacherPath : studentPath, {
          params: { path: { courseId, lectureId } },
          ...buildJsonRequestInit(),
        });
        if (!active) return;
        if (!teacher && accessDenied(response.status)) return accessLost();
        setQuestions(data);
      } catch {
        if (active) setQuestions(undefined);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [apiBaseUrl, courseId, lectureId, teacher, revision]);

  function refresh() {
    setLoading(true);
    setFailure(undefined);
    setRevision((value) => value + 1);
  }

  const refreshOnReturn = useEffectEvent(() => {
    if (!busy && document.visibilityState === 'visible') refresh();
  });
  useEffect(() => {
    document.addEventListener('visibilitychange', refreshOnReturn);
    return () =>
      document.removeEventListener('visibilitychange', refreshOnReturn);
  }, []);

  async function save(
    action: () => Promise<{ response: Response }>,
    id?: string,
  ) {
    setFailure(undefined);
    setSaving(true);
    try {
      const { response } = await action();
      if (response.ok) {
        refresh();
        return true;
      }
      if (accessDenied(response.status)) {
        if (!props.teacher) props.reload();
        else refresh();
      } else {
        setFailure({
          id,
          message: response.status === 409 ? copy.conflict : copy.failed,
        });
      }
    } catch {
      setFailure({ id, message: copy.failed });
    } finally {
      setSaving(false);
    }
    return false;
  }

  const api = buildBrowserApiClient({ baseUrl: apiBaseUrl });
  const path = { courseId, lectureId };
  function ask(text: string) {
    return save(() =>
      api.POST(studentPath, {
        params: { path },
        body: { text },
        ...buildJsonRequestInit(),
      }),
    );
  }
  function answer(questionId: string, text: string) {
    return save(
      () =>
        api.POST(`${teacherPath}/{questionId}/answer`, {
          params: { path: { ...path, questionId } },
          body: { text },
          ...buildJsonRequestInit(),
        }),
      questionId,
    );
  }
  function hide(questionId: string) {
    return save(
      () =>
        api.POST(`${teacherPath}/{questionId}/hide`, {
          params: { path: { ...path, questionId } },
          ...buildJsonRequestInit(),
        }),
      questionId,
    );
  }

  return (
    <section
      dir="rtl"
      aria-label={copy.heading}
      aria-busy={busy}
      className={
        teacher
          ? 'mt-4 border-t border-line pt-4'
          : 'mt-6 rounded-2xl border border-line bg-canvas px-5 py-6 sm:px-8'
      }
    >
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="studio-title text-xl font-extrabold">{copy.heading}</h2>
        <Button
          size="sm"
          variant="outline"
          className="max-sm:size-11 max-sm:p-0"
          disabled={busy}
          onClick={refresh}
        >
          <RefreshCw className="size-4" aria-hidden />
          <span className="max-sm:sr-only">{copy.refresh}</span>
        </Button>
      </header>
      {loading && (
        <p role="status" className="text-sm text-muted">
          {copy.loading}
        </p>
      )}
      {!questions && !loading && (
        <p role="alert" className="text-accent">
          {copy.error}
        </p>
      )}
      {questions && !teacher && (
        <MessageForm copy={copy} busy={busy} answering={false} submit={ask} />
      )}
      {failure && !failure.id && (
        <p role="alert" className="mt-3 text-accent">
          {failure.message}
        </p>
      )}
      {questions?.length === 0 && (
        <p className="mt-5 border-t border-line pt-5 text-sm text-muted">
          {copy.empty}
        </p>
      )}
      <ul className="divide-y divide-line">
        {questions?.map(({ id, ...question }) => {
          const hidden = 'hidden' in question && question.hidden;
          return (
            <li
              key={id}
              className="space-y-4 py-5 last:pb-0 first:mt-5 first:border-t first:border-line"
            >
              <p
                dir="auto"
                className="font-bold leading-loose wrap-anywhere whitespace-pre-wrap"
              >
                {question.text}
              </p>
              {question.answer ? (
                <div className="space-y-1 border-s-2 border-accent ps-4">
                  <p className="text-sm font-bold text-accent">
                    {copy.answered}
                  </p>
                  <p
                    dir="auto"
                    className="leading-loose wrap-anywhere whitespace-pre-wrap"
                  >
                    {question.answer.text}
                  </p>
                </div>
              ) : !teacher ? (
                <p className="text-sm font-semibold text-muted">
                  {copy.waiting}
                </p>
              ) : (
                !hidden && (
                  <MessageForm
                    copy={copy}
                    busy={busy}
                    answering
                    submit={(text) => answer(id, text)}
                  />
                )
              )}
              {teacher &&
                (hidden ? (
                  <p className="flex items-center gap-2 text-sm font-bold text-muted">
                    <EyeOff className="size-4" aria-hidden />
                    {copy.hidden}
                  </p>
                ) : (
                  <HideQuestion
                    copy={copy}
                    busy={busy}
                    hide={() => void hide(id)}
                  />
                ))}
              {failure?.id === id && (
                <div className="flex flex-wrap items-center gap-3">
                  <p role="alert" className="text-accent">
                    {failure.message}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={refresh}
                  >
                    {copy.refresh}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
