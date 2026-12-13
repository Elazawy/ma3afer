'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { TeacherDashboardResponse } from '@ma3afer/shared';
import { BookOpenCheck, ShieldCheck } from 'lucide-react';
import {
  resolveAuthenticatedHomeRoute,
  useWorkspaceSignOut,
} from '@/components/shell/useWorkspaceSignOut';
import { WorkspaceFrame } from '@/components/shell/WorkspaceFrame';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { fetchCurrentSession } from '@/lib/api/auth';
import { fetchTeacherDashboard } from '@/lib/api/teacher-dashboard';

interface TeacherDashboardViewProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type ViewState =
  | { kind: 'loading' }
  | { kind: 'redirect'; to: string }
  | { kind: 'error' }
  | { kind: 'ready'; data: TeacherDashboardResponse };

export function TeacherDashboardView({
  messages,
  apiBaseUrl,
}: TeacherDashboardViewProps): React.JSX.Element {
  const router = useRouter();
  const { signingOut, handleSignOut } = useWorkspaceSignOut(apiBaseUrl);
  const [state, setState] = useState<ViewState>({ kind: 'loading' });

  const resolveDashboardState = useCallback(async (): Promise<ViewState> => {
    const dashboard = await fetchTeacherDashboard({ baseUrl: apiBaseUrl });

    if (dashboard.state === 'ok') {
      return { kind: 'ready', data: dashboard.data };
    }

    if (dashboard.state === 'unauthenticated') {
      return { kind: 'redirect', to: '/' };
    }

    if (dashboard.state === 'onboarding_required') {
      return { kind: 'redirect', to: '/onboarding' };
    }

    if (dashboard.state === 'approval_required') {
      return { kind: 'redirect', to: '/teacher/apply' };
    }

    if (dashboard.state === 'forbidden') {
      const session = await fetchCurrentSession({ baseUrl: apiBaseUrl });
      if (session.state === 'authenticated') {
        return {
          kind: 'redirect',
          to: resolveAuthenticatedHomeRoute(session.user),
        };
      }
      if (session.state === 'unauthenticated') {
        return { kind: 'redirect', to: '/' };
      }
    }

    return { kind: 'error' };
  }, [apiBaseUrl]);

  useEffect(() => {
    let active = true;
    void resolveDashboardState().then((next) => {
      if (active) {
        setState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [resolveDashboardState]);

  useEffect(() => {
    if (state.kind === 'redirect') {
      router.replace(state.to);
    }
  }, [router, state]);

  const handleRetry = useCallback(() => {
    setState({ kind: 'loading' });
    void resolveDashboardState().then(setState);
  }, [resolveDashboardState]);

  const copy = messages.teacherDashboard;

  return (
    <WorkspaceFrame
      messages={messages}
      title={copy.pageTitle}
      subtitle={copy.pageSubtitle}
      badgeLabel={state.kind === 'ready' ? copy.badge : undefined}
      badgeVariant="flare"
      user={state.kind === 'ready' ? state.data.user : null}
      onSignOut={state.kind === 'ready' ? handleSignOut : undefined}
      signingOut={signingOut}
    >
      {state.kind === 'loading' || state.kind === 'redirect' ? (
        <div
          role="status"
          aria-busy="true"
          className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6 font-body text-base font-bold"
        >
          {copy.loadingMessage}
        </div>
      ) : null}

      {state.kind === 'error' ? (
        <div className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-6 text-[var(--color-cyan-display)]">
          <p role="alert" className="font-body text-base font-bold">
            {copy.loadError}
          </p>
          <Button variant="inverted" onClick={handleRetry}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {state.kind === 'ready' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section
            aria-labelledby="teacher-permissions-heading"
            className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--color-border)] pb-4">
              <div className="space-y-1">
                <h2
                  id="teacher-permissions-heading"
                  className="flex items-center gap-2 text-xl font-black"
                >
                  <BookOpenCheck
                    className="h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {'// '}
                    {copy.permissionsHeading}
                  </span>
                </h2>
                <p className="font-body text-sm font-bold">
                  {copy.permissionsSubtitle}
                </p>
              </div>
              <Badge variant="ink">
                {copy.permissionsCountLabel}:{' '}
                <bdi dir="ltr" className="tabular-telemetry">
                  {state.data.permissions.length}
                </bdi>
              </Badge>
            </div>

            {state.data.permissions.length === 0 ? (
              <p className="mt-4 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4 font-body text-sm font-bold">
                {copy.emptyPermissions}
              </p>
            ) : (
              <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {state.data.permissions.map((permission) => {
                  const grantedAt = formatLocalizedTimestamp(
                    permission.grantedAt,
                  );
                  return (
                    <li
                      key={permission.id}
                      className="space-y-2 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-base font-black">
                          {permission.subject.nameAr}
                        </span>
                        <Badge variant="flare">{permission.grade.nameAr}</Badge>
                      </div>
                      {grantedAt ? (
                        <p className="font-body text-xs font-bold">
                          {copy.permissionGrantedAtLabel}:{' '}
                          <bdi
                            dir="ltr"
                            className="tabular-telemetry font-mono font-bold"
                          >
                            {grantedAt}
                          </bdi>
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <aside className="space-y-6 lg:col-span-5">
            <section
              aria-labelledby="teacher-profile-heading"
              className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)]"
            >
              <div className="border-b-2 border-[var(--color-border)] px-5 py-3">
                <h2
                  id="teacher-profile-heading"
                  className="flex items-center gap-2 text-lg font-black"
                >
                  <ShieldCheck
                    className="h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {'// '}
                    {copy.profileHeading}
                  </span>
                </h2>
              </div>

              <dl className="divide-y-2 divide-[var(--color-border)]">
                {state.data.user.displayName ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-xs font-extrabold">
                      {copy.displayNameLabel}
                    </dt>
                    <dd className="text-base font-black">
                      {state.data.user.displayName}
                    </dd>
                  </div>
                ) : null}

                {state.data.user.email ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-xs font-extrabold">
                      {copy.emailLabel}
                    </dt>
                    <dd>
                      <bdi
                        dir="ltr"
                        className="tabular-telemetry font-mono text-sm font-bold"
                      >
                        {state.data.user.email}
                      </bdi>
                    </dd>
                  </div>
                ) : null}

                {state.data.application.phone ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-xs font-extrabold">
                      {copy.phoneLabel}
                    </dt>
                    <dd className="flex flex-wrap items-center gap-2">
                      <bdi
                        dir="ltr"
                        className="tabular-telemetry font-mono text-sm font-bold"
                      >
                        {state.data.application.phone}
                      </bdi>
                      <Badge
                        variant={
                          state.data.application.phoneVerified ? 'flare' : 'ink'
                        }
                      >
                        {state.data.application.phoneVerified
                          ? copy.phoneVerifiedBadge
                          : copy.phoneUnverifiedBadge}
                      </Badge>
                    </dd>
                  </div>
                ) : null}

                {state.data.application.yearsOfExperience !== null ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-xs font-extrabold">
                      {copy.yearsOfExperienceLabel}
                    </dt>
                    <dd className="font-body text-sm font-black">
                      <bdi dir="ltr" className="tabular-telemetry">
                        {state.data.application.yearsOfExperience}
                      </bdi>{' '}
                      {copy.yearsUnit}
                    </dd>
                  </div>
                ) : null}

                {(() => {
                  const approvedAt = state.data.application.approvedAt
                    ? formatLocalizedTimestamp(
                        state.data.application.approvedAt,
                      )
                    : null;
                  return approvedAt ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                      <dt className="text-xs font-extrabold">
                        {copy.approvedAtLabel}
                      </dt>
                      <dd>
                        <bdi
                          dir="ltr"
                          className="tabular-telemetry font-mono text-xs font-bold"
                        >
                          {approvedAt}
                        </bdi>
                      </dd>
                    </div>
                  ) : null;
                })()}
              </dl>
            </section>

            <section className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-5 text-[var(--color-ink)]">
              <h3 className="text-base font-black">
                <span className="text-[var(--color-flare-text)]">{'// '}</span>
                {copy.nextStepsHeading}
              </h3>
              <p className="mt-2 font-body text-sm font-bold leading-relaxed">
                {copy.nextStepsBody}
              </p>
            </section>
          </aside>
        </div>
      ) : null}
    </WorkspaceFrame>
  );
}
