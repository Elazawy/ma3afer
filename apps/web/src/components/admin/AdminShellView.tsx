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
import { AdminCatalogWorkspace } from './AdminCatalogWorkspace';
import { AdminTeacherApplicationsWorkspace } from './AdminTeacherApplicationsWorkspace';
import { AdminTeachingPermissionsWorkspace } from './AdminTeachingPermissionsWorkspace';

export type AdminSection =
  'catalog' | 'teacherApplications' | 'teachingPermissions';

const TAB_ID_BY_SECTION: Record<AdminSection, string> = {
  catalog: 'admin-section-tab-catalog',
  teacherApplications: 'admin-section-tab-teacher-applications',
  teachingPermissions: 'admin-section-tab-teaching-permissions',
};

interface AdminShellViewProps {
  messages: AppMessages;
  apiBaseUrl?: string;
  initialSection?: AdminSection;
}

type State =
  | { kind: 'loading' }
  | { kind: 'redirect'; to: string }
  | { kind: 'error' }
  | { kind: 'ready'; user: CurrentUser };

export function AdminShellView({
  messages,
  apiBaseUrl,
  initialSection = 'catalog',
}: AdminShellViewProps): React.JSX.Element {
  const router = useRouter();
  const { signingOut, handleSignOut } = useWorkspaceSignOut(apiBaseUrl);
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [activeSection, setActiveSection] =
    useState<AdminSection>(initialSection);
  const [selectedPermissionsTeacherId, setSelectedPermissionsTeacherId] =
    useState<string | null>(null);

  const resolveSession = useCallback(async (): Promise<State> => {
    const session = await fetchCurrentSession({ baseUrl: apiBaseUrl });
    if (session.state === 'unauthenticated') {
      return { kind: 'redirect', to: '/' };
    }
    if (session.state === 'error') {
      return { kind: 'error' };
    }
    if (session.user.role !== 'ADMIN') {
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

  const copy = messages.adminShell;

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
          className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6 font-body text-base font-bold"
        >
          {messages.workspace.loadingSession}
        </div>
      ) : null}

      {state.kind === 'error' ? (
        <div className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-6 text-[var(--color-cyan-display)]">
          <p role="alert" className="font-body text-base font-bold">
            {messages.workspace.sessionError}
          </p>
          <Button variant="inverted" onClick={handleRetry}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {state.kind === 'ready' ? (
        <div className="space-y-6">
          <section className="space-y-5 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6">
            <h2 className="text-xl font-black">
              {'// '}
              {copy.headline}
            </h2>
            <p className="max-w-[65ch] font-body text-base font-bold leading-relaxed">
              {copy.description}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/settings/devices"
                className={cn(
                  buttonVariants({ variant: 'default', size: 'default' }),
                )}
              >
                {copy.devicesCta}
              </Link>
              <Link
                href="/"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'default' }),
                )}
              >
                {copy.backHomeCta}
              </Link>
            </div>
          </section>

          <div
            role="tablist"
            aria-label={copy.pageTitle}
            className="flex flex-wrap gap-2 border-b-2 border-[var(--color-border)] pb-4"
          >
            <button
              type="button"
              id="admin-section-tab-catalog"
              role="tab"
              aria-selected={activeSection === 'catalog'}
              aria-controls="admin-section-panel"
              onClick={() => setActiveSection('catalog')}
              className={cn(
                'border-2 border-[var(--color-border)] px-5 py-2.5 text-sm font-black transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]',
                activeSection === 'catalog'
                  ? 'bg-[var(--color-flare-slab)] text-[var(--color-cyan-display)]'
                  : 'bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-canvas-deep)]',
              )}
            >
              {copy.tabs.catalog}
            </button>

            <button
              type="button"
              id="admin-section-tab-teacher-applications"
              role="tab"
              aria-selected={activeSection === 'teacherApplications'}
              aria-controls="admin-section-panel"
              onClick={() => setActiveSection('teacherApplications')}
              className={cn(
                'border-2 border-[var(--color-border)] px-5 py-2.5 text-sm font-black transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]',
                activeSection === 'teacherApplications'
                  ? 'bg-[var(--color-flare-slab)] text-[var(--color-cyan-display)]'
                  : 'bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-canvas-deep)]',
              )}
            >
              {copy.tabs.teacherApplications}
            </button>

            <button
              type="button"
              id="admin-section-tab-teaching-permissions"
              role="tab"
              aria-selected={activeSection === 'teachingPermissions'}
              aria-controls="admin-section-panel"
              onClick={() => setActiveSection('teachingPermissions')}
              className={cn(
                'border-2 border-[var(--color-border)] px-5 py-2.5 text-sm font-black transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]',
                activeSection === 'teachingPermissions'
                  ? 'bg-[var(--color-flare-slab)] text-[var(--color-cyan-display)]'
                  : 'bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-canvas-deep)]',
              )}
            >
              {copy.tabs.teachingPermissions}
            </button>
          </div>

          <div
            id="admin-section-panel"
            role="tabpanel"
            aria-labelledby={TAB_ID_BY_SECTION[activeSection]}
          >
            {activeSection === 'catalog' ? (
              <AdminCatalogWorkspace
                messages={messages}
                apiBaseUrl={apiBaseUrl}
              />
            ) : activeSection === 'teacherApplications' ? (
              <AdminTeacherApplicationsWorkspace
                messages={messages}
                apiBaseUrl={apiBaseUrl}
                onManageTeachingPermissions={(teacherId) => {
                  setSelectedPermissionsTeacherId(teacherId);
                  setActiveSection('teachingPermissions');
                }}
              />
            ) : (
              <AdminTeachingPermissionsWorkspace
                key={selectedPermissionsTeacherId ?? 'all'}
                messages={messages}
                apiBaseUrl={apiBaseUrl}
                initialTeacherId={selectedPermissionsTeacherId}
              />
            )}
          </div>
        </div>
      ) : null}
    </WorkspaceFrame>
  );
}
