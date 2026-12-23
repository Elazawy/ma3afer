'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CurrentUser } from '@ma3afer/shared';
import {
  resolveAuthenticatedHomeRoute,
  useWorkspaceSignOut,
} from '@/components/shell/useWorkspaceSignOut';
import { AccountNotifications } from '@/components/shell/AccountNotifications';
import { WorkspaceFrame } from '@/components/shell/WorkspaceFrame';
import { Button, buttonVariants } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { fetchCurrentSession } from '@/lib/api/auth';
import { cn } from '@/lib/utils';
import { AdminStudentDevices } from './AdminStudentDevices';
import { AdminContentLimits } from './AdminContentLimits';
import { AdminPlatformCommission } from './AdminPlatformCommission';
import { AdminRefundsWorkspace } from './AdminRefundsWorkspace';
import { AdminPayouts } from './AdminPayouts';
import { AdminCatalogWorkspace } from './AdminCatalogWorkspace';
import { AdminRechargeCodesWorkspace } from './AdminRechargeCodesWorkspace';
import { AdminCoursesWorkspace } from './AdminCoursesWorkspace';
import { AdminTeacherApplicationsWorkspace } from './AdminTeacherApplicationsWorkspace';
import { AdminTeachingPermissionsWorkspace } from './AdminTeachingPermissionsWorkspace';

const TAB_ID_BY_SECTION = {
  catalog: 'admin-section-tab-catalog',
  teacherApplications: 'admin-section-tab-teacher-applications',
  teachingPermissions: 'admin-section-tab-teaching-permissions',
  courses: 'admin-section-tab-courses',
  rechargeCodes: 'admin-section-tab-recharge-codes',
  contentLimits: 'admin-section-tab-content-limits',
  platformCommission: 'admin-section-tab-platform-commission',
  refunds: 'admin-section-tab-refunds',
  payouts: 'admin-section-tab-payouts',
  studentDevices: 'admin-section-tab-student-devices',
};

export type AdminSection = keyof typeof TAB_ID_BY_SECTION;
const sections = Object.keys(TAB_ID_BY_SECTION) as AdminSection[];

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
      badgeVariant="accent"
      user={state.kind === 'ready' ? state.user : null}
      onSignOut={state.kind === 'ready' ? handleSignOut : undefined}
      signingOut={signingOut}
    >
      {state.kind === 'loading' || state.kind === 'redirect' ? (
        <div
          role="status"
          aria-busy="true"
          className="rounded-2xl border border-line bg-canvas p-4 sm:p-6 text-base font-bold"
        >
          {messages.workspace.loadingSession}
        </div>
      ) : null}

      {state.kind === 'error' ? (
        <div className="space-y-4 rounded-2xl border border-transparent bg-tint p-6 text-accent">
          <p role="alert" className="text-base font-bold">
            {messages.workspace.sessionError}
          </p>
          <Button variant="inverted" onClick={handleRetry}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {state.kind === 'ready' ? (
        <div className="space-y-6">
          {state.user.teacherApplicationStatus ? (
            <AccountNotifications
              key={state.user.id}
              expectedUserId={state.user.id}
              onSessionChange={handleRetry}
              messages={messages}
              apiBaseUrl={apiBaseUrl}
            />
          ) : null}
          <section className="space-y-5 rounded-2xl border border-line bg-canvas p-4 sm:p-6">
            <h2 className="text-xl font-extrabold">{copy.headline}</h2>
            <p className="max-w-[65ch] text-base font-medium leading-loose">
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
            className="flex flex-wrap gap-2 border-b border-line pb-4"
          >
            {sections.map((section) => (
              <button
                key={section}
                type="button"
                id={TAB_ID_BY_SECTION[section]}
                role="tab"
                aria-selected={activeSection === section}
                aria-controls="admin-section-panel"
                onClick={() => setActiveSection(section)}
                className="studio-tab"
              >
                {copy.tabs[section]}
              </button>
            ))}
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
            ) : activeSection === 'contentLimits' ? (
              <AdminContentLimits messages={messages} apiBaseUrl={apiBaseUrl} />
            ) : activeSection === 'platformCommission' ? (
              <AdminPlatformCommission
                messages={messages}
                apiBaseUrl={apiBaseUrl}
              />
            ) : activeSection === 'studentDevices' ? (
              <AdminStudentDevices
                messages={messages}
                apiBaseUrl={apiBaseUrl}
              />
            ) : activeSection === 'payouts' ? (
              <AdminPayouts messages={messages} apiBaseUrl={apiBaseUrl} />
            ) : activeSection === 'refunds' ? (
              <AdminRefundsWorkspace
                messages={messages}
                apiBaseUrl={apiBaseUrl}
              />
            ) : activeSection === 'rechargeCodes' ? (
              <AdminRechargeCodesWorkspace
                messages={messages}
                apiBaseUrl={apiBaseUrl}
              />
            ) : activeSection === 'courses' ? (
              <AdminCoursesWorkspace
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
