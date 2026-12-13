'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import type { CurrentUser } from '@ma3afer/shared';
import { LogOut } from 'lucide-react';
import { ThemeToggle } from '@/components/shell/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';

interface WorkspaceFrameProps {
  messages: AppMessages;
  title: string;
  subtitle?: string;
  badgeLabel?: string;
  badgeVariant?: 'default' | 'accent' | 'ink' | 'alert';
  user?: CurrentUser | null;
  onSignOut?: () => void;
  signingOut?: boolean;
  children: ReactNode;
}

export function WorkspaceFrame({
  messages,
  title,
  subtitle,
  badgeLabel,
  badgeVariant = 'ink',
  user,
  onSignOut,
  signingOut = false,
  children,
}: WorkspaceFrameProps): React.JSX.Element {
  const { workspace } = messages;
  const workspaceLink: [string, string] | null =
    user?.role === 'ADMIN'
      ? ['/admin', workspace.adminPortalLink]
      : user?.role === 'STUDENT' && user.onboardingCompleted
        ? ['/student', workspace.studentHomeLink]
        : user?.role === 'TEACHER' &&
            user.onboardingCompleted &&
            user.teacherApplicationStatus === 'APPROVED'
          ? ['/teacher', workspace.teacherDashboardLink]
          : null;

  return (
    <div className="min-h-dvh bg-subtle">
      <header className="border-b border-line bg-canvas">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-7 lg:px-10">
          <Link href="/" className="wordmark">
            {messages.brand.name}
          </Link>
          <nav
            aria-label={messages.nav.homeLabel}
            className="order-last flex w-full flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-3 text-sm font-bold lg:order-none lg:w-auto lg:border-0 lg:pt-0 [&_a:hover]:text-accent"
          >
            <Link href="/">{workspace.homeLink}</Link>
            {workspaceLink && (
              <Link href={workspaceLink[0]}>{workspaceLink[1]}</Link>
            )}
            {user && (user.onboardingCompleted || user.role === 'ADMIN') && (
              <Link href="/settings/devices">{workspace.devicesLink}</Link>
            )}
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            {user && (
              <Badge className="hidden sm:inline-flex" variant="accent">
                {messages.auth.roles[user.role]}
              </Badge>
            )}
            <ThemeToggle copy={messages.theme} />
            {onSignOut && (
              <Button
                variant="outline"
                size="sm"
                disabled={signingOut}
                onClick={onSignOut}
              >
                <LogOut
                  className="size-4 rtl:scale-x-[-1]"
                  aria-hidden="true"
                />
                {signingOut ? workspace.signingOutLabel : workspace.signOutCta}
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-7 lg:px-10 lg:py-12">
        <div className="mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="studio-title text-2xl font-extrabold leading-snug sm:text-4xl">
              {title}
            </h1>
            {badgeLabel && <Badge variant={badgeVariant}>{badgeLabel}</Badge>}
          </div>
          {subtitle && (
            <p className="mt-4 max-w-[65ch] text-base text-muted">{subtitle}</p>
          )}
        </div>
        {children}
      </main>
    </div>
  );
}
