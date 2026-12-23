'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { StudentHomeResponse } from '@ma3afer/shared';
import { Laptop } from 'lucide-react';
import {
  resolveAuthenticatedHomeRoute,
  useWorkspaceSignOut,
} from '@/components/shell/useWorkspaceSignOut';
import { AccountNotifications } from '@/components/shell/AccountNotifications';
import { WorkspaceFrame } from '@/components/shell/WorkspaceFrame';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { fetchCurrentSession } from '@/lib/api/auth';
import { fetchStudentHome } from '@/lib/api/onboarding';
import { cn } from '@/lib/utils';
import { StudentContentCodes } from './StudentContentCodes';
import { StudentWalletPanel } from './StudentWalletPanel';

interface StudentHomeViewProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type ViewState =
  | { kind: 'loading' }
  | { kind: 'redirect'; to: string }
  | { kind: 'error' }
  | { kind: 'ready'; data: StudentHomeResponse };

export function StudentHomeView({
  messages,
  apiBaseUrl,
}: StudentHomeViewProps): React.JSX.Element {
  const router = useRouter();
  const { signingOut, handleSignOut } = useWorkspaceSignOut(apiBaseUrl);
  const [inboxVersion, setInboxVersion] = useState(0);
  const [state, setState] = useState<ViewState>({ kind: 'loading' });

  const resolveHomeState = useCallback(async (): Promise<ViewState> => {
    const home = await fetchStudentHome({ baseUrl: apiBaseUrl });

    if (home.state === 'ok') {
      return { kind: 'ready', data: home.data };
    }

    if (home.state === 'unauthenticated') {
      return { kind: 'redirect', to: '/' };
    }

    if (home.state === 'onboarding_required') {
      return { kind: 'redirect', to: '/onboarding' };
    }

    if (home.state === 'forbidden') {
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
    void resolveHomeState().then((next) => {
      if (active) {
        setState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [resolveHomeState]);

  useEffect(() => {
    if (state.kind === 'redirect') {
      router.replace(state.to);
    }
  }, [router, state]);

  const handleRetry = useCallback(() => {
    setState({ kind: 'loading' });
    void resolveHomeState().then(setState);
  }, [resolveHomeState]);

  const copy = messages.studentHome;
  const studentActions = state.kind === 'ready' && {
    messages,
    apiBaseUrl,
    profile: state.data.profile,
    onPhoneVerified: (phone: string) =>
      setState({
        ...state,
        data: {
          ...state.data,
          profile: { ...state.data.profile, phone, phoneVerified: true },
        },
      }),
  };

  return (
    <WorkspaceFrame
      messages={messages}
      title={copy.pageTitle}
      subtitle={
        state.kind === 'ready'
          ? `${copy.welcomePrefix} ${state.data.profile.fullNameAr}`
          : undefined
      }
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

      {state.kind === 'ready' && studentActions ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section
            aria-labelledby="student-profile-heading"
            className="rounded-2xl border border-line bg-canvas lg:col-span-7"
          >
            <div className="border-b border-line px-5 py-5">
              <h2
                id="student-profile-heading"
                className="text-lg font-extrabold"
              >
                {copy.profileHeading}
              </h2>
            </div>

            <dl className="divide-y divide-line">
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <dt className="text-sm font-semibold text-muted">
                  {copy.fullNameLabel}
                </dt>
                <dd className="text-base font-extrabold">
                  {state.data.profile.fullNameAr}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <dt className="text-sm font-semibold text-muted">
                  {copy.gradeLabel}
                </dt>
                <dd className="text-sm font-bold">
                  {state.data.profile.grade.nameAr}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <dt className="text-sm font-semibold text-muted">
                  {copy.trackLabel}
                </dt>
                <dd className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold">
                    {state.data.profile.track.nameAr}
                  </span>
                  <Badge variant="accent">
                    {copy.systemLabels[state.data.profile.track.system]}
                  </Badge>
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <dt className="text-sm font-semibold text-muted">
                  {copy.governorateLabel}
                </dt>
                <dd className="text-sm font-bold">
                  {state.data.profile.governorateNameAr}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <dt className="text-sm font-semibold text-muted">
                  {copy.phoneLabel}
                </dt>
                <dd className="flex flex-wrap items-center gap-2">
                  <bdi
                    dir="ltr"
                    className="tabular-nums font-mono text-sm font-bold"
                  >
                    {state.data.profile.phone}
                  </bdi>
                  <Badge
                    variant={
                      state.data.profile.phoneVerified ? 'accent' : 'ink'
                    }
                  >
                    {state.data.profile.phoneVerified
                      ? copy.phoneVerifiedBadge
                      : copy.phoneUnverifiedBadge}
                  </Badge>
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <dt className="text-sm font-semibold text-muted">
                  {copy.parentPhoneLabel}
                </dt>
                <dd>
                  <bdi
                    dir="ltr"
                    className="tabular-nums font-mono text-sm font-bold"
                  >
                    {state.data.profile.parentPhone}
                  </bdi>
                </dd>
              </div>
            </dl>
          </section>

          <aside
            key={state.data.profile.id}
            className="order-first min-w-0 space-y-6 lg:order-last lg:col-span-5"
          >
            <StudentContentCodes
              expectedUserId={state.data.user.id}
              {...studentActions}
            />
            <AccountNotifications
              key={inboxVersion}
              expectedUserId={state.data.user.id}
              onSessionChange={handleRetry}
              messages={messages}
              apiBaseUrl={apiBaseUrl}
            />
            <StudentWalletPanel
              {...studentActions}
              onWalletChange={() => setInboxVersion((version) => version + 1)}
            />
            <section
              aria-labelledby="student-devices-heading"
              className="rounded-2xl border border-line bg-canvas p-4 sm:p-5"
            >
              <div className="flex items-center gap-2">
                <Laptop className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2
                  id="student-devices-heading"
                  className="text-lg font-extrabold"
                >
                  {copy.devicesHeading}
                </h2>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-2xl border border-transparent bg-tint px-4 py-3 text-accent">
                <span className="text-sm font-semibold text-muted">
                  {copy.devicesCountLabel}
                </span>
                <span
                  dir="ltr"
                  className="tabular-nums font-mono text-lg font-extrabold"
                >
                  {state.data.registeredDevicesCount} /{' '}
                  {state.data.maxRegisteredDevices}
                </span>
              </div>

              <Link
                href="/settings/devices"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'default' }),
                  'mt-4 w-full',
                )}
              >
                {copy.manageDevicesCta}
              </Link>
            </section>
          </aside>
        </div>
      ) : null}
    </WorkspaceFrame>
  );
}
