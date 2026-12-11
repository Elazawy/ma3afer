'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CurrentUser } from '@ma3afer/shared';
import {
  resolveAuthenticatedHomeRoute,
  useWorkspaceSignOut,
} from '@/components/shell/useWorkspaceSignOut';
import { WorkspaceFrame } from '@/components/shell/WorkspaceFrame';
import { Button, buttonVariants } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { fetchCurrentSession } from '@/lib/api/auth';
import { cn } from '@/lib/utils';

interface TeacherApplyViewProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type State =
  | { kind: 'loading' }
  | { kind: 'redirect'; to: string }
  | { kind: 'error' }
  | { kind: 'ready'; user: CurrentUser };

export function TeacherApplyView({
  messages,
  apiBaseUrl,
}: TeacherApplyViewProps): React.JSX.Element {
  const router = useRouter();
  const { signingOut, handleSignOut } = useWorkspaceSignOut(apiBaseUrl);
  const [state, setState] = useState<State>({ kind: 'loading' });

  const resolveSession = useCallback(async (): Promise<State> => {
    const session = await fetchCurrentSession({ baseUrl: apiBaseUrl });
    if (session.state === 'unauthenticated') {
      return { kind: 'redirect', to: '/' };
    }
    if (session.state === 'error') {
      return { kind: 'error' };
    }
    if (session.user.role !== 'TEACHER' || !session.user.onboardingCompleted) {
      return {
        kind: 'redirect',
        to: resolveAuthenticatedHomeRoute(session.user),
      };
    }
    return { kind: 'ready', user: session.user };
  }, [apiBaseUrl]);

  useEffect(() => {
    let active = true;
    void resolveSession().then((next) => {
      if (active) {
        setState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [resolveSession]);

  useEffect(() => {
    if (state.kind === 'redirect') {
      router.replace(state.to);
    }
  }, [router, state]);

  const handleRetry = useCallback(() => {
    setState({ kind: 'loading' });
    void resolveSession().then(setState);
  }, [resolveSession]);

  const copy = messages.teacherApply;

  return (
    <WorkspaceFrame
      messages={messages}
      title={copy.pageTitle}
      badgeLabel={copy.badge}
      badgeVariant="flare"
      user={state.kind === 'ready' ? state.user : null}
      onSignOut={state.kind === 'ready' ? handleSignOut : undefined}
      signingOut={signingOut}
    >
      {state.kind === 'loading' || state.kind === 'redirect' ? (
        <div
          role="status"
          aria-busy="true"
          className="border-2 border-[var(--color-ink)] bg-[var(--color-canvas)] p-6 font-body text-base font-bold"
        >
          {messages.workspace.loadingSession}
        </div>
      ) : null}

      {state.kind === 'error' ? (
        <div className="space-y-4 border-2 border-[var(--color-ink)] bg-[var(--color-flare-slab)] p-6 text-[var(--color-cyan-display)]">
          <p role="alert" className="font-body text-base font-bold">
            {messages.workspace.sessionError}
          </p>
          <Button variant="inverted" onClick={handleRetry}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {state.kind === 'ready' ? (
        <section className="space-y-5 border-2 border-[var(--color-ink)] bg-[var(--color-canvas)] p-6">
          <h2 className="text-xl font-black">
            {'// '}
            {copy.headline}
          </h2>
          <p className="max-w-[65ch] font-body text-base font-bold leading-relaxed">
            {copy.description}
          </p>
          <p className="border-2 border-[var(--color-ink)] bg-[var(--color-flare-action)] px-4 py-3 font-body text-sm font-bold">
            {copy.exemptNote}
          </p>
          <div>
            <h3 className="text-sm font-extrabold">{copy.checklistHeading}</h3>
            <ul className="mt-2 space-y-2 border-2 border-[var(--color-ink)] p-4 font-body text-sm font-bold">
              {copy.checklistItems.map((item) => (
                <li key={item}>
                  {'// '}
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: 'outline', size: 'default' }),
            )}
          >
            {copy.backHomeCta}
          </Link>
        </section>
      ) : null}
    </WorkspaceFrame>
  );
}
