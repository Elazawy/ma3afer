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
  badgeVariant?: 'default' | 'flare' | 'ink' | 'alert';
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
  return (
    <div className="min-h-dvh bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <header className="border-b-2 border-[var(--color-border)] bg-[var(--color-canvas)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xl font-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-ink)]"
            >
              <span>{messages.brand.name}</span>
              <span className="text-[var(--color-flare-text)]">{'//'}</span>
            </Link>

            <nav
              aria-label={messages.nav.homeLabel}
              className="flex flex-wrap items-center gap-3 text-xs font-extrabold sm:text-sm"
            >
              <Link
                href="/"
                className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-ink)]"
              >
                {messages.workspace.homeLink}
              </Link>
              {user && user.role === 'STUDENT' && user.onboardingCompleted ? (
                <>
                  <span
                    aria-hidden="true"
                    className="text-[var(--color-flare-text)]"
                  >
                    {'//'}
                  </span>
                  <Link
                    href="/student"
                    className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-ink)]"
                  >
                    {messages.workspace.studentHomeLink}
                  </Link>
                </>
              ) : null}
              {user &&
              user.role === 'TEACHER' &&
              user.onboardingCompleted &&
              user.teacherApplicationStatus === 'APPROVED' ? (
                <>
                  <span
                    aria-hidden="true"
                    className="text-[var(--color-flare-text)]"
                  >
                    {'//'}
                  </span>
                  <Link
                    href="/teacher"
                    className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-ink)]"
                  >
                    {messages.workspace.teacherDashboardLink}
                  </Link>
                </>
              ) : null}
              {user && user.role === 'ADMIN' ? (
                <>
                  <span
                    aria-hidden="true"
                    className="text-[var(--color-flare-text)]"
                  >
                    {'//'}
                  </span>
                  <Link
                    href="/admin"
                    className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-ink)]"
                  >
                    {messages.workspace.adminPortalLink}
                  </Link>
                </>
              ) : null}
              {user && (user.onboardingCompleted || user.role === 'ADMIN') ? (
                <>
                  <span
                    aria-hidden="true"
                    className="text-[var(--color-flare-text)]"
                  >
                    {'//'}
                  </span>
                  <Link
                    href="/settings/devices"
                    className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-ink)]"
                  >
                    {messages.workspace.devicesLink}
                  </Link>
                </>
              ) : null}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ThemeToggle copy={messages.theme} />
            {user ? (
              <Badge variant="flare">{messages.auth.roles[user.role]}</Badge>
            ) : null}
            {onSignOut ? (
              <Button
                variant="outline"
                size="sm"
                disabled={signingOut}
                onClick={onSignOut}
              >
                <LogOut
                  className="h-4 w-4 shrink-0 rtl:scale-x-[-1]"
                  aria-hidden="true"
                />
                <span>
                  {signingOut
                    ? messages.workspace.signingOutLabel
                    : messages.workspace.signOutCta}
                </span>
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-5 py-5 text-[var(--color-cyan-display)] sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-black leading-snug sm:text-3xl">
              {'// '}
              {title}
            </h1>
            {badgeLabel ? (
              <Badge variant={badgeVariant}>{badgeLabel}</Badge>
            ) : null}
          </div>
          {subtitle ? (
            <p className="mt-2 max-w-[65ch] font-body text-sm font-bold leading-relaxed sm:text-base">
              {subtitle}
            </p>
          ) : null}
        </div>

        {children}
      </main>
    </div>
  );
}
