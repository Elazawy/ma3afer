'use client';

import { lectureCompleted } from '@ma3afer/shared';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { QuizGateNotice } from './QuizGateNotice';
import {
  ArrowRight,
  ClipboardCheck,
  Download,
  FileText,
  Play,
  PlayCircle,
  X,
} from 'lucide-react';
import { LectureQuestions } from '@/components/LectureQuestions';
import { PublicHeader } from '@/components/shell/PublicHeader';
import { Button } from '@/components/ui/button';
import { useAccessRefresh } from './use-access-refresh';
import { AccessDeadline } from './AccessDeadline';
import { LectureQuizAttempt } from './LectureQuizAttempt';
import { PaidVideoPlayer, type VideoProgressUpdate } from './PaidVideoPlayer';
import type { AppMessages } from '@/i18n';
import { fetchCurrentSession, getGoogleSignInUrl } from '@/lib/api/auth';
import { getOrCreateBrowserDeviceId } from '@/lib/api/device-id';
import type { components } from '@/lib/api/generated/schema';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
} from '@/lib/api/json-request';

type Lecture = components['schemas']['StudyLectureDto'];
type Gate = components['schemas']['QuizGateDto'];
type State =
  Lecture | { gate: Gate } | 'loading' | 'unavailable' | 'signIn' | 'error';
const icons = { ATTACHMENT: FileText, VIDEO: PlayCircle, QUIZ: ClipboardCheck };

function failure(status: number) {
  if (status === 401) return 'signIn';
  return status >= 500 ? 'error' : 'unavailable';
}

function signIn() {
  window.location.assign(
    getGoogleSignInUrl({
      returnTo: window.location.pathname + window.location.hash,
      deviceId: getOrCreateBrowserDeviceId(),
    }),
  );
}

export function LectureStudy({
  courseId,
  lectureId,
  messages,
}: {
  courseId: string;
  lectureId: string;
  messages: AppMessages;
}) {
  const copy = messages.study;
  const [state, setState] = useState<State>('loading');
  const [failedItem, setFailedItem] = useState<string>();
  const [pending, setPending] = useState<string>();
  const [selected, setSelected] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  const saveProgress = useCallback(
    (
      itemId: string,
      { watchedPercent, remainingViews, viewLimit }: VideoProgressUpdate,
    ) => {
      setState((current) => {
        if (typeof current !== 'object' || !('items' in current))
          return current;
        const previous = current.items.find((item) => item.id === itemId);
        if (!previous) return current;
        // A delayed stop response must not undo a newer progress report.
        const percent = Math.max(
          previous.watchedPercent ?? 0,
          watchedPercent ?? 0,
        );
        const limit = viewLimit ?? previous.viewLimit;
        const remaining =
          limit === previous.viewLimit && previous.remainingViews !== undefined
            ? Math.min(
                previous.remainingViews,
                remainingViews ?? previous.remainingViews,
              )
            : remainingViews;
        if (
          previous.watchedPercent === percent &&
          previous.viewLimit === limit &&
          previous.remainingViews === remaining
        )
          return current;
        const items = current.items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                watchedPercent: percent,
                viewLimit: limit,
                remainingViews: remaining,
              }
            : item,
        );
        return { ...current, items, completed: lectureCompleted(items) };
      });
    },
    [],
  );

  function reload() {
    setSelected(undefined);
    setState('loading');
    setAttempt((value) => value + 1);
  }
  useAccessRefresh(
    typeof state === 'object' && 'items' in state ? state.expiresAt : undefined,
    reload,
  );

  useEffect(() => {
    let active = true;
    async function load(canRefresh = true): Promise<void> {
      try {
        const { data, error, response } = await buildBrowserApiClient().GET(
          '/student/courses/{courseId}/lectures/{lectureId}',
          {
            params: { path: { courseId, lectureId } },
            ...buildJsonRequestInit(),
          },
        );
        if (!active) return;
        if (response.status === 401 && canRefresh) {
          const session = await fetchCurrentSession();
          if (!active) return;
          if (session.state === 'error') return setState('error');
          if (session.state === 'authenticated') return load(false);
        }
        if (error?.code === 'QUIZ_GATE' && error.gate)
          setState({ gate: error.gate });
        else setState(data ?? failure(response.status));
      } catch {
        if (active) setState('error');
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [courseId, lectureId, attempt]);

  const loaded = typeof state === 'object' && 'items' in state;
  useEffect(() => {
    if (loaded && window.location.hash.startsWith('#item-')) {
      document
        .getElementById(window.location.hash.slice(1))
        ?.scrollIntoView?.();
    }
  }, [loaded]);

  async function download(itemId: string) {
    setFailedItem(undefined);
    setPending(itemId);
    try {
      const { data, response } = await buildBrowserApiClient().GET(
        '/student/courses/{courseId}/lectures/{lectureId}/items/{itemId}/attachment',
        {
          params: { path: { courseId, lectureId, itemId } },
          ...buildJsonRequestInit(),
        },
      );
      if (!data) {
        if (response.status >= 500) return setFailedItem(itemId);
        // A PDF can become unavailable independently of the Lecture.
        if (response.status === 404) {
          reload();
          return;
        }
        return setState(failure(response.status));
      }
      window.location.assign(data.url);
    } catch {
      setFailedItem(itemId);
    } finally {
      setPending(undefined);
    }
  }

  return (
    <div dir="rtl" className="min-h-dvh bg-subtle">
      <PublicHeader messages={messages} />
      <main className="mx-auto max-w-3xl px-4 py-7 sm:py-12">
        <Link
          href={`/courses/${courseId}#lecture-${lectureId}`}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-muted hover:text-accent"
        >
          <ArrowRight className="size-4" aria-hidden />
          {copy.back}
        </Link>
        <section className="mt-4 rounded-2xl border border-line bg-canvas px-5 sm:px-8">
          {typeof state === 'string' ? (
            <div className="space-y-4 py-8">
              <p
                role={state === 'loading' ? 'status' : 'alert'}
                className="font-bold leading-loose"
              >
                {copy[state]}
              </p>
              {state === 'signIn' ? (
                <Button onClick={signIn}>
                  {messages.auth.signInWithGoogleCta}
                </Button>
              ) : (
                state !== 'loading' && (
                  <Button onClick={reload}>
                    {messages.workspace.retryCta}
                  </Button>
                )
              )}
            </div>
          ) : 'gate' in state ? (
            <QuizGateNotice gate={state.gate} courseId={courseId} copy={copy} />
          ) : (
            <>
              <header className="space-y-3 border-b border-line py-6">
                <h1 className="studio-title text-2xl font-extrabold wrap-anywhere sm:text-3xl">
                  {state.title}
                </h1>
                {state.items.some((item) => item.type === 'VIDEO') && (
                  <p role="status" className="text-sm font-bold text-accent">
                    {state.completed ? copy.completed : copy.incomplete}
                  </p>
                )}
                <AccessDeadline
                  expiresAt={state.expiresAt}
                  messages={messages}
                />
              </header>
              {!state.items.length && (
                <p className="py-6 text-muted">{copy.empty}</p>
              )}
              <ol className="divide-y divide-line">
                {state.items.map((item, index) => {
                  const Icon = icons[item.type];
                  const open = selected === item.id;
                  const action = open ? copy.closeVideo : copy.playVideo;
                  const ActionIcon = open ? X : Play;
                  return (
                    <li
                      key={item.id}
                      id={`item-${item.id}`}
                      className="flex flex-wrap items-center justify-between gap-4 py-5"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-subtle">
                          <Icon className="size-5" aria-hidden />
                        </span>
                        <div className="min-w-0 space-y-1 wrap-anywhere">
                          <p className="text-xs font-semibold text-muted">
                            {index + 1} ·{' '}
                            {messages.publicCourse.itemTypes[item.type]}
                          </p>
                          <h2 className="font-extrabold">{item.title}</h2>
                          {item.type === 'VIDEO' && (
                            <div className="space-y-1 text-sm text-muted">
                              <p>
                                {copy.watched.replace(
                                  '{percent}',
                                  String(item.watchedPercent ?? 0),
                                )}
                              </p>
                              {item.remainingViews !== undefined &&
                                item.viewLimit !== undefined && (
                                  <p
                                    aria-live="polite"
                                    className="font-semibold text-ink"
                                  >
                                    {copy.remainingViews
                                      .replace(
                                        '{remaining}',
                                        String(item.remainingViews),
                                      )
                                      .replace(
                                        '{limit}',
                                        String(item.viewLimit),
                                      )}
                                  </p>
                                )}
                              {!open && item.remainingViews === 0 && (
                                <p className="font-semibold text-accent">
                                  {copy.viewLimitReached}
                                </p>
                              )}
                              <progress
                                className="block h-1.5 w-32 max-w-full accent-accent"
                                aria-label={item.title}
                                max={100}
                                value={item.watchedPercent ?? 0}
                              />
                            </div>
                          )}
                          {item.type === 'ATTACHMENT' && (
                            <p className="text-sm text-muted">
                              <bdi>{item.fileName ?? copy.missing}</bdi>
                            </p>
                          )}
                        </div>
                      </div>
                      {item.type === 'VIDEO' && (
                        <Button
                          size="sm"
                          variant={open ? 'outline' : 'default'}
                          aria-label={action + ' ' + item.title}
                          aria-expanded={open}
                          disabled={!open && item.remainingViews === 0}
                          onClick={() =>
                            setSelected(open ? undefined : item.id)
                          }
                        >
                          <ActionIcon className="size-4" aria-hidden />
                          {action}
                        </Button>
                      )}
                      {item.type === 'QUIZ' && (
                        <LectureQuizAttempt
                          path={{ courseId, lectureId, itemId: item.id }}
                          item={item}
                          copy={copy}
                          reload={reload}
                        />
                      )}
                      {open && (
                        <PaidVideoPlayer
                          onProgress={saveProgress}
                          path={{ courseId, lectureId, itemId: item.id }}
                          title={item.title}
                          messages={messages}
                        />
                      )}
                      {item.fileName && (
                        <Button
                          size="sm"
                          disabled={!!pending}
                          onClick={() => void download(item.id)}
                          aria-label={copy.download + ' ' + item.title}
                        >
                          <Download className="size-4" aria-hidden />
                          {pending === item.id ? copy.preparing : copy.download}
                        </Button>
                      )}
                      {failedItem === item.id && (
                        <p
                          className="w-full text-sm font-semibold text-accent"
                          role="alert"
                        >
                          {copy.error}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </section>
        {loaded && state.questionsAvailable && (
          <LectureQuestions
            courseId={courseId}
            lectureId={lectureId}
            copy={messages.lectureQuestions}
            teacher={false}
            reload={reload}
          />
        )}
      </main>
    </div>
  );
}
