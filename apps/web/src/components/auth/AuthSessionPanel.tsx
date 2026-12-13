'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AUTH_ERROR_CODES,
  AUTH_ERROR_QUERY_PARAM,
  type CurrentUser,
} from '@ma3afer/shared';
import { ArrowLeft, LogOut, RotateCw } from 'lucide-react';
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
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="size-[2.35em] shrink-0 rounded-full bg-white p-[.38em]"
    >
      <path
        fill="#FFC107"
        d="M43.6 20H24v8h11.3A12 12 0 1 1 32 15l5.7-5.7A20 20 0 1 0 44 24c0-1.34-.13-2.68-.4-4Z"
      />
      <path
        fill="#EA4335"
        d="M6.3 14.7 13 19.6A12 12 0 0 1 32 15l5.7-5.7A20 20 0 0 0 6.3 14.7Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.15 0 9.84-1.95 13.38-5.15l-6.2-5.23A12 12 0 0 1 13 28.4l-6.65 5.1A20 20 0 0 0 24 44Z"
      />
      <path
        fill="#4285F4"
        d="M43.6 20H24v8h11.3a12 12 0 0 1-4.12 5.62l6.2 5.23A20 20 0 0 0 44 24c0-1.34-.13-2.68-.4-4Z"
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

  if (panelState.kind === 'authenticated') {
    const { user } = panelState;
    const target = getAuthenticatedRouteTarget(user, copy.routes);
    return (
      <section
        aria-label={copy.signedInTitle}
        aria-busy={signingOut}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-bold">
              {user.displayName ?? user.email ?? copy.signedInTitle}
            </h2>
            {user.email && user.displayName && (
              <p className="mt-1 text-sm text-muted">
                <bdi dir="ltr">{user.email}</bdi>
              </p>
            )}
          </div>
          <Badge variant="ink">{copy.roles[user.role]}</Badge>
        </div>
        <p className="text-sm text-muted">
          {user.onboardingCompleted
            ? copy.onboardingStates.completed
            : copy.onboardingStates.pending}
        </p>
        {signOutError && (
          <p role="alert" className="text-accent">
            {signOutError}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Link
            id="account-session"
            href={target.href}
            className={cn(buttonVariants(), 'grow scroll-mt-24')}
          >
            {target.label}
            <ArrowLeft size={18} aria-hidden="true" />
          </Link>
          <Button
            variant="outline"
            disabled={signingOut}
            onClick={handleSignOut}
          >
            <LogOut size={18} aria-hidden="true" />
            {signingOut ? copy.signingOutLabel : copy.signOutCta}
          </Button>
        </div>
      </section>
    );
  }
  return (
    <section
      aria-labelledby="auth-session-heading"
      aria-busy={panelState.kind === 'loading'}
      className="space-y-3"
    >
      <h2 id="auth-session-heading" className="sr-only">
        {copy.unauthenticatedHeadline}
      </h2>
      <a
        id="account-session"
        href={panelState.kind === 'loading' ? undefined : googleSignInHref}
        className={cn(
          buttonVariants(),
          'scroll-mt-24 min-h-[clamp(3.25rem,4.9vw,4.9rem)] w-full gap-[1em] px-2 py-1 text-[clamp(1rem,1.6vw,1.6rem)] font-semibold md:max-lg:gap-2 md:max-lg:text-sm lg:justify-start lg:ps-[2vw] lg:gap-[1.25em]',
        )}
      >
        <GoogleMark />
        {panelState.kind === 'loading'
          ? copy.loadingMessage
          : copy.signInWithGoogleCta}
      </a>
      {authError === AUTH_ERROR_CODES.GOOGLE_CANCELLED && (
        <p role="alert" className="text-sm text-accent">
          {copy.errors.googleCancelled}
        </p>
      )}
      {panelState.kind === 'error' && (
        <div className="flex flex-wrap items-center gap-x-3 text-sm">
          <p role="alert" className="text-muted">
            {panelState.reason === 'network_error'
              ? copy.errors.networkError
              : copy.errors.unexpectedError}
          </p>
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-accent hover:underline"
            onClick={handleRetry}
          >
            <RotateCw size={16} aria-hidden="true" />
            {copy.retryCta}
          </button>
        </div>
      )}
    </section>
  );
}
