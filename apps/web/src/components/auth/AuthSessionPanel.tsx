'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AUTH_ERROR_CODES,
  AUTH_ERROR_QUERY_PARAM,
  type CurrentUser,
} from '@ma3afer/shared';
import {
  ArrowLeft,
  LogOut,
  RotateCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import {
  fetchCurrentSession,
  getGoogleSignInUrl,
  signOutSession,
  type CurrentSessionResult,
} from '@/lib/api/auth';
import { getOrCreateBrowserDeviceId } from '@/lib/api/device-id';
import { resolveAuthenticatedHomeRoute } from '@/lib/auth-routes';
import { cn } from '@/lib/utils';

interface AuthSessionPanelProps {
  copy: AppMessages['auth'];
  apiBaseUrl?: string;
  initialAuthError?: string | null;
  returnTo?: string;
}

type PanelState =
  | { kind: 'loading' }
  | { kind: 'unauthenticated' }
  | { kind: 'authenticated'; user: CurrentUser }
  | {
      kind: 'error';
      reason: 'network_error' | 'invalid_response' | 'unexpected_status';
    };

function getBadgeMeta(
  kind: PanelState['kind'],
  copy: AppMessages['auth'],
): {
  variant: 'default' | 'flare' | 'ink' | 'alert';
  label: string;
} {
  const map: Record<
    PanelState['kind'],
    { variant: 'default' | 'flare' | 'ink' | 'alert'; label: string }
  > = {
    authenticated: { variant: 'flare', label: copy.badges.active },
    error: { variant: 'alert', label: copy.badges.error },
    loading: { variant: 'default', label: copy.badges.loading },
    unauthenticated: { variant: 'ink', label: copy.badges.guest },
  };
  return map[kind];
}

function readCancelledQueryError(initialAuthError: string | null): boolean {
  if (initialAuthError === AUTH_ERROR_CODES.GOOGLE_CANCELLED) {
    return true;
  }
  if (typeof window === 'undefined') {
    return false;
  }
  return (
    new URLSearchParams(window.location.search).get(AUTH_ERROR_QUERY_PARAM) ===
    AUTH_ERROR_CODES.GOOGLE_CANCELLED
  );
}

function toPanelState(result: CurrentSessionResult): PanelState {
  if (result.state === 'authenticated') {
    return { kind: 'authenticated', user: result.user };
  }
  if (result.state === 'unauthenticated') {
    return { kind: 'unauthenticated' };
  }
  return { kind: 'error', reason: result.reason };
}

function GoogleMark(): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
      className="h-4.5 w-4.5 shrink-0"
    >
      <path
        fill="currentColor"
        d="M12.24 10.285V14.4h6.806c-.275 1.765-2.056 5.174-6.806 5.174-4.095 0-7.439-3.389-7.439-7.574s3.345-7.574 7.439-7.574c2.33 0 3.891.989 4.785 1.849l3.254-3.138C18.189 1.186 15.479 0 12.24 0c-6.635 0-12 5.365-12 12s5.365 12 12 12c6.926 0 11.52-4.869 11.52-11.726 0-.788-.085-1.39-.189-1.989H12.24z"
      />
    </svg>
  );
}

async function loadAuthSessionViewState(
  apiBaseUrl: string | undefined,
  initialAuthError: string | null,
): Promise<{
  panelState: PanelState;
  authError: string | null | undefined;
  deviceId: string;
}> {
  const deviceId = getOrCreateBrowserDeviceId();
  const result = await fetchCurrentSession({ baseUrl: apiBaseUrl });
  const authError =
    result.state === 'authenticated'
      ? null
      : readCancelledQueryError(initialAuthError)
        ? AUTH_ERROR_CODES.GOOGLE_CANCELLED
        : undefined;

  return {
    panelState: toPanelState(result),
    authError,
    deviceId,
  };
}

const ROUTE_LABEL_BY_HREF: Record<string, keyof AppMessages['auth']['routes']> =
  {
    '/admin': 'goToAdminCta',
    '/onboarding': 'continueOnboardingCta',
    '/teacher': 'goToTeacherDashboardCta',
    '/teacher/apply': 'goToTeacherApplyCta',
    '/student': 'goToStudentHomeCta',
  };

function getAuthenticatedRouteTarget(
  user: CurrentUser,
  routes: AppMessages['auth']['routes'],
): { href: string; label: string } {
  const href = resolveAuthenticatedHomeRoute(user);
  const labelKey = ROUTE_LABEL_BY_HREF[href] ?? 'goToStudentHomeCta';
  return { href, label: routes[labelKey] };
}

export function AuthSessionPanel({
  copy,
  apiBaseUrl,
  initialAuthError = null,
  returnTo = '/',
}: AuthSessionPanelProps): React.JSX.Element {
  const [panelState, setPanelState] = useState<PanelState>({ kind: 'loading' });
  const [authError, setAuthError] = useState<string | null>(initialAuthError);
  const [deviceId, setDeviceId] = useState<string | undefined>(undefined);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadAuthSessionViewState(apiBaseUrl, initialAuthError).then((next) => {
      if (!active) {
        return;
      }
      setDeviceId(next.deviceId);
      if (next.authError !== undefined) {
        setAuthError(next.authError);
      }
      setPanelState(next.panelState);
    });
    return () => {
      active = false;
    };
  }, [apiBaseUrl, initialAuthError]);

  const handleRetry = useCallback(() => {
    setPanelState({ kind: 'loading' });
    setSignOutError(null);
    void loadAuthSessionViewState(apiBaseUrl, initialAuthError).then((next) => {
      setDeviceId(next.deviceId);
      if (next.authError !== undefined) {
        setAuthError(next.authError);
      }
      setPanelState(next.panelState);
    });
  }, [apiBaseUrl, initialAuthError]);

  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    setSignOutError(null);
    try {
      await signOutSession({ baseUrl: apiBaseUrl });
      setAuthError(null);
      setPanelState({ kind: 'unauthenticated' });
    } catch {
      setSignOutError(copy.errors.signOutFailed);
    } finally {
      setSigningOut(false);
    }
  }, [apiBaseUrl, copy.errors.signOutFailed]);

  const googleSignInHref = getGoogleSignInUrl({
    baseUrl: apiBaseUrl,
    returnTo,
    deviceId,
  });
  const badge = getBadgeMeta(panelState.kind, copy);
  const headingTitle =
    panelState.kind === 'authenticated'
      ? copy.signedInTitle
      : copy.sectionTitle;

  return (
    <section
      id="account-session"
      aria-labelledby="auth-session-heading"
      aria-busy={
        panelState.kind === 'loading' || signingOut ? 'true' : undefined
      }
      className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--color-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          {panelState.kind === 'authenticated' ? (
            <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <h2 id="auth-session-heading" className="text-sm font-extrabold">
            {'// '}
            {headingTitle}
          </h2>
        </div>
        <Badge variant={badge.variant} className="shrink-0 whitespace-nowrap">
          {badge.label}
        </Badge>
      </div>

      <div className="space-y-4 px-4 py-4">
        {authError === AUTH_ERROR_CODES.GOOGLE_CANCELLED ? (
          <p
            role="alert"
            className="border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-3 py-2 font-body text-sm font-bold leading-relaxed text-[var(--color-cyan-display)]"
          >
            {copy.errors.googleCancelled}
          </p>
        ) : null}

        {panelState.kind === 'loading' ? (
          <p className="font-body text-sm font-bold leading-relaxed">
            {copy.loadingMessage}
          </p>
        ) : null}

        {panelState.kind === 'unauthenticated' ? (
          <div className="space-y-3">
            <h3 className="text-base font-black leading-snug">
              {copy.unauthenticatedHeadline}
            </h3>
            <p className="font-body text-sm font-bold leading-relaxed">
              {copy.unauthenticatedDescription}
            </p>
            <a
              href={googleSignInHref}
              className={cn(
                buttonVariants({ variant: 'default', size: 'default' }),
                'w-full',
              )}
            >
              <GoogleMark />
              <span>{copy.signInWithGoogleCta}</span>
            </a>
          </div>
        ) : null}

        {panelState.kind === 'authenticated' ? (
          <div className="space-y-4">
            <div className="border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] px-3 py-3 text-[var(--color-on-flare)]">
              <p className="text-base font-black leading-snug">
                {panelState.user.displayName ??
                  panelState.user.email ??
                  copy.roles[panelState.user.role]}
              </p>
              {panelState.user.email ? (
                <p className="tabular-telemetry mt-1 text-start font-mono text-xs font-bold">
                  <bdi dir="ltr">{panelState.user.email}</bdi>
                </p>
              ) : null}
            </div>

            <dl className="divide-y-2 divide-[var(--color-border)] border-2 border-[var(--color-border)]">
              <div className="flex items-center justify-between gap-4 px-3 py-2.5">
                <dt className="text-xs font-bold">{copy.roleLabel}</dt>
                <dd>
                  <Badge variant="ink">
                    {copy.roles[panelState.user.role]}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-3 py-2.5">
                <dt className="text-xs font-bold">{copy.onboardingLabel}</dt>
                <dd className="text-xs font-extrabold">
                  {panelState.user.onboardingCompleted
                    ? copy.onboardingStates.completed
                    : copy.onboardingStates.pending}
                </dd>
              </div>
            </dl>

            {signOutError ? (
              <p
                role="alert"
                className="border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-3 py-2 font-body text-sm font-bold leading-relaxed text-[var(--color-cyan-display)]"
              >
                {signOutError}
              </p>
            ) : null}

            {(() => {
              const target = getAuthenticatedRouteTarget(
                panelState.user,
                copy.routes,
              );
              return (
                <Link
                  href={target.href}
                  className={cn(
                    buttonVariants({ variant: 'default', size: 'default' }),
                    'w-full',
                  )}
                >
                  <span>{target.label}</span>
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              );
            })()}

            <Button
              variant="outline"
              size="default"
              className="w-full"
              disabled={signingOut}
              onClick={handleSignOut}
            >
              <LogOut
                className="h-4 w-4 shrink-0 rtl:scale-x-[-1]"
                aria-hidden="true"
              />
              <span>{signingOut ? copy.signingOutLabel : copy.signOutCta}</span>
            </Button>
          </div>
        ) : null}

        {panelState.kind === 'error' ? (
          <div className="space-y-3">
            <p
              role="alert"
              className="border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-3 py-2 font-body text-sm font-bold leading-relaxed text-[var(--color-cyan-display)]"
            >
              {panelState.reason === 'network_error'
                ? copy.errors.networkError
                : copy.errors.unexpectedError}
            </p>
            <Button
              variant="outline"
              size="default"
              className="w-full"
              onClick={handleRetry}
            >
              <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.retryCta}</span>
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
