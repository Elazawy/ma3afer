'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type {
  TeacherCourse,
  TeacherCoursesResponse,
  TeacherDashboardResponse,
} from '@ma3afer/shared';
import { BookOpenCheck, ShieldCheck } from 'lucide-react';
import {
  resolveAuthenticatedHomeRoute,
  useWorkspaceSignOut,
} from '@/components/shell/useWorkspaceSignOut';
import { AccountNotifications } from '@/components/shell/AccountNotifications';
import { WorkspaceFrame } from '@/components/shell/WorkspaceFrame';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { fetchCurrentSession } from '@/lib/api/auth';
import { fetchTeacherCourses } from '@/lib/api/teacher-courses';
import { fetchTeacherDashboard } from '@/lib/api/teacher-dashboard';
import { TeacherProfileForm } from './TeacherProfileForm';
import { TeacherContentCodes } from './TeacherContentCodes';
import { TeacherEarningsPanel } from './TeacherEarningsPanel';
import { TeacherPayouts } from './TeacherPayouts';
import { TeacherCoursesSection } from './TeacherCoursesSection';
import { resolveTeacherGateRedirect } from './course-form-helpers';

interface TeacherDashboardViewProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type ViewState =
  | { kind: 'loading' }
  | { kind: 'redirect'; to: string }
  | { kind: 'error' }
  | {
      kind: 'ready';
      data: TeacherDashboardResponse;
      coursesData: TeacherCoursesResponse | null;
      coursesLoadError: boolean;
      earningsRefresh?: 'loading' | 'error';
    };

export function TeacherDashboardView({
  messages,
  apiBaseUrl,
}: TeacherDashboardViewProps): React.JSX.Element {
  const router = useRouter();
  const { signingOut, handleSignOut } = useWorkspaceSignOut(apiBaseUrl);
  const [state, setState] = useState<ViewState>({ kind: 'loading' });

  const resolveForbiddenTarget = useCallback(async (): Promise<
    string | null
  > => {
    const session = await fetchCurrentSession({ baseUrl: apiBaseUrl });
    if (session.state === 'authenticated') {
      return resolveAuthenticatedHomeRoute(session.user);
    }
    if (session.state === 'unauthenticated') {
      return '/';
    }
    return null;
  }, [apiBaseUrl]);

  const resolveDashboardState = useCallback(async (): Promise<ViewState> => {
    const load = () =>
      Promise.all([
        fetchTeacherDashboard({ baseUrl: apiBaseUrl }),
        fetchTeacherCourses({ baseUrl: apiBaseUrl }),
      ]);
    let [dashboard, coursesResult] = await load();
    if (
      dashboard.state === 'unauthenticated' ||
      coursesResult.state === 'unauthenticated'
    ) {
      // An email link can outlive the short-lived access cookie.
      const target = await resolveForbiddenTarget();
      if (!target) return { kind: 'error' };
      if (target !== '/teacher') return { kind: 'redirect', to: target };
      [dashboard, coursesResult] = await load();
    }

    const redirectTo = await resolveTeacherGateRedirect(
      [dashboard.state, coursesResult.state],
      resolveForbiddenTarget,
    );
    if (redirectTo) {
      return { kind: 'redirect', to: redirectTo };
    }

    if (dashboard.state !== 'ok') {
      return { kind: 'error' };
    }

    return {
      kind: 'ready',
      data: dashboard.data,
      coursesData: coursesResult.state === 'ok' ? coursesResult.data : null,
      coursesLoadError: coursesResult.state !== 'ok',
    };
  }, [apiBaseUrl, resolveForbiddenTarget]);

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

  const handleRetryCourses = useCallback(() => {
    void fetchTeacherCourses({ baseUrl: apiBaseUrl }).then(
      async (coursesResult) => {
        const redirectTo = await resolveTeacherGateRedirect(
          [coursesResult.state],
          resolveForbiddenTarget,
        );
        if (redirectTo) {
          setState({ kind: 'redirect', to: redirectTo });
          return;
        }
        setState((prev) => {
          if (prev.kind !== 'ready') {
            return prev;
          }
          return {
            ...prev,
            coursesData:
              coursesResult.state === 'ok' ? coursesResult.data : null,
            coursesLoadError: coursesResult.state !== 'ok',
          };
        });
      },
    );
  }, [apiBaseUrl, resolveForbiddenTarget]);

  const handleCourseCreated = useCallback((course: TeacherCourse) => {
    setState((prev) => {
      if (prev.kind !== 'ready' || !prev.coursesData) {
        return prev;
      }
      return {
        ...prev,
        coursesData: {
          ...prev.coursesData,
          courses: [
            course,
            ...prev.coursesData.courses.filter((item) => item.id !== course.id),
          ],
        },
      };
    });
  }, []);

  const latestRefresh = useRef(0);
  async function refreshEarnings() {
    const request = ++latestRefresh.current;
    setState((prev) =>
      prev.kind === 'ready' ? { ...prev, earningsRefresh: 'loading' } : prev,
    );
    const dashboard = await fetchTeacherDashboard({ baseUrl: apiBaseUrl });
    if (request !== latestRefresh.current) return;
    setState((prev) => {
      if (prev.kind !== 'ready' || prev.earningsRefresh !== 'loading')
        return prev;
      if (
        dashboard.state !== 'ok' ||
        prev.data.user.id !== dashboard.data.user.id
      ) {
        return { ...prev, earningsRefresh: 'error' };
      }
      return {
        ...prev,
        earningsRefresh: undefined,
        data: { ...prev.data, earnings: dashboard.data.earnings },
      };
    });
  }

  const copy = messages.teacherDashboard;

  return (
    <WorkspaceFrame
      messages={messages}
      title={copy.pageTitle}
      subtitle={copy.pageSubtitle}
      badgeLabel={state.kind === 'ready' ? copy.badge : undefined}
      badgeVariant="accent"
      user={state.kind === 'ready' ? state.data.user : null}
      onSignOut={state.kind === 'ready' ? handleSignOut : undefined}
      signingOut={signingOut}
    >
      {state.kind === 'loading' || state.kind === 'redirect' ? (
        <div
          role="status"
          aria-busy="true"
          className="rounded-2xl border border-line bg-canvas p-4 sm:p-6 text-base font-bold"
        >
          {copy.loadingMessage}
        </div>
      ) : null}

      {state.kind === 'error' ? (
        <div className="space-y-4 rounded-2xl border border-transparent bg-tint p-6 text-accent">
          <p role="alert" className="text-base font-bold">
            {copy.loadError}
          </p>
          <Button variant="inverted" onClick={handleRetry}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {state.kind === 'ready' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <TeacherEarningsPanel
              messages={messages}
              earnings={state.data.earnings}
              refresh={state.earningsRefresh}
              onRetry={refreshEarnings}
            />
            {!state.earningsRefresh && (
              <TeacherPayouts
                teacherId={state.data.user.id}
                apiBaseUrl={apiBaseUrl}
                onRefresh={refreshEarnings}
                messages={messages}
                earnings={state.data.earnings}
              />
            )}
            <TeacherContentCodes
              spendablePiasters={
                state.earningsRefresh
                  ? null
                  : state.data.earnings.spendablePiasters
              }
              messages={messages}
              apiBaseUrl={apiBaseUrl}
              onEarningsChanged={refreshEarnings}
            />
            <TeacherCoursesSection
              messages={messages}
              coursesData={state.coursesData}
              coursesLoadError={state.coursesLoadError}
              onRetryCourses={handleRetryCourses}
              onCourseCreated={handleCourseCreated}
              apiBaseUrl={apiBaseUrl}
            />

            <section
              aria-labelledby="teacher-permissions-heading"
              className="rounded-2xl border border-line bg-canvas p-4 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div className="space-y-1">
                  <h2
                    id="teacher-permissions-heading"
                    className="flex items-center gap-2 text-xl font-extrabold"
                  >
                    <BookOpenCheck
                      className="h-5 w-5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{copy.permissionsHeading}</span>
                  </h2>
                  <p className="text-sm font-bold">
                    {copy.permissionsSubtitle}
                  </p>
                </div>
                <Badge variant="ink">
                  {copy.permissionsCountLabel}:{' '}
                  <bdi dir="ltr" className="tabular-nums">
                    {state.data.permissions.length}
                  </bdi>
                </Badge>
              </div>

              {state.data.permissions.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-line bg-subtle p-4 text-sm font-bold">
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
                        className="space-y-2 rounded-2xl border border-line bg-subtle p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-base font-extrabold">
                            {permission.subject.nameAr}
                          </span>
                          <Badge variant="accent">
                            {permission.grade.nameAr}
                          </Badge>
                        </div>
                        {grantedAt ? (
                          <p className="text-sm font-medium">
                            {copy.permissionGrantedAtLabel}:{' '}
                            <bdi
                              dir="ltr"
                              className="tabular-nums font-mono font-bold"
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
          </div>

          <aside className="space-y-6 lg:col-span-5">
            <AccountNotifications
              key={state.data.user.id}
              expectedUserId={state.data.user.id}
              onSessionChange={handleRetry}
              messages={messages}
              apiBaseUrl={apiBaseUrl}
            />
            <TeacherProfileForm
              profile={state.data.profile}
              teacherId={state.data.user.id}
              copy={messages.teacherProfile}
              apiBaseUrl={apiBaseUrl}
            />
            <section
              aria-labelledby="teacher-profile-heading"
              className="rounded-2xl border border-line bg-canvas"
            >
              <div className="border-b border-line px-5 py-5">
                <h2
                  id="teacher-profile-heading"
                  className="flex items-center gap-2 text-lg font-extrabold"
                >
                  <ShieldCheck
                    className="h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{copy.profileHeading}</span>
                </h2>
              </div>

              <dl className="divide-y divide-line">
                {state.data.user.displayName ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.displayNameLabel}
                    </dt>
                    <dd className="text-base font-extrabold">
                      {state.data.user.displayName}
                    </dd>
                  </div>
                ) : null}

                {state.data.user.email ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.emailLabel}
                    </dt>
                    <dd>
                      <bdi
                        dir="ltr"
                        className="tabular-nums font-mono text-sm font-bold"
                      >
                        {state.data.user.email}
                      </bdi>
                    </dd>
                  </div>
                ) : null}

                {state.data.application.phone ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.phoneLabel}
                    </dt>
                    <dd className="flex flex-wrap items-center gap-2">
                      <bdi
                        dir="ltr"
                        className="tabular-nums font-mono text-sm font-bold"
                      >
                        {state.data.application.phone}
                      </bdi>
                      <Badge
                        variant={
                          state.data.application.phoneVerified
                            ? 'accent'
                            : 'ink'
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
                    <dt className="text-sm font-semibold text-muted">
                      {copy.yearsOfExperienceLabel}
                    </dt>
                    <dd className="text-sm font-bold">
                      <bdi dir="ltr" className="tabular-nums">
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
                      <dt className="text-sm font-semibold text-muted">
                        {copy.approvedAtLabel}
                      </dt>
                      <dd>
                        <bdi
                          dir="ltr"
                          className="tabular-nums font-mono text-sm font-medium"
                        >
                          {approvedAt}
                        </bdi>
                      </dd>
                    </div>
                  ) : null;
                })()}
              </dl>
            </section>

            <section className="rounded-2xl border border-line bg-subtle p-5 text-ink">
              <h3 className="text-base font-extrabold">
                {copy.nextStepsHeading}
              </h3>
              <p className="mt-2 text-sm font-medium leading-loose">
                {copy.nextStepsBody}
              </p>
            </section>
          </aside>
        </div>
      ) : null}
    </WorkspaceFrame>
  );
}
