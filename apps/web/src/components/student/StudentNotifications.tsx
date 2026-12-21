'use client';

import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { fetchStudentNotifications } from '@/lib/api/notifications';

type Inbox = NonNullable<Awaited<ReturnType<typeof fetchStudentNotifications>>>;

export function StudentNotifications({
  expectedUserId,
  onSessionChange,
  messages,
  apiBaseUrl,
}: {
  expectedUserId: string;
  onSessionChange: () => void;
  messages: AppMessages;
  apiBaseUrl?: string;
}) {
  const copy = messages.studentHome.notifications;
  const [attempt, setAttempt] = useState(0);
  const [inbox, setInbox] = useState<Inbox | 'loading' | 'error'>('loading');
  useEffect(() => {
    let active = true;
    void fetchStudentNotifications(expectedUserId, apiBaseUrl).then(
      (data) => {
        if (!active) return;
        if (data === null) onSessionChange();
        else setInbox(data);
      },
      () => {
        if (active) setInbox('error');
      },
    );
    return () => {
      active = false;
    };
  }, [apiBaseUrl, attempt, expectedUserId, onSessionChange]);

  return (
    <section
      dir="rtl"
      aria-labelledby="notifications-heading"
      className="rounded-2xl border border-line bg-canvas px-4 py-4 sm:px-5"
    >
      <h2
        id="notifications-heading"
        className="studio-title flex items-center gap-2 text-lg font-extrabold"
      >
        <Bell aria-hidden="true" className="size-5" />
        {copy.heading}
      </h2>
      <div aria-live="polite" className="mt-2 text-sm">
        {inbox === 'loading' ? (
          <p className="text-muted">{copy.loading}</p>
        ) : inbox === 'error' ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-accent">{copy.loadError}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setInbox('loading');
                setAttempt((value) => value + 1);
              }}
            >
              {messages.workspace.retryCta}
            </Button>
          </div>
        ) : inbox.length === 0 ? (
          <p className="text-muted">{copy.empty}</p>
        ) : (
          <ol className="max-h-64 divide-y divide-line overflow-y-auto">
            {inbox.map((item) => (
              <li key={item.id} className="space-y-1 py-3 last:pb-0">
                <p className="text-base font-bold wrap-anywhere">
                  {item.messageAr}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={item.href}
                    className="inline-flex min-h-11 items-center font-bold text-accent underline underline-offset-4"
                  >
                    {copy.links[item.href] ?? item.linkLabelAr}
                  </a>
                  <time
                    className="text-xs text-muted"
                    dateTime={item.createdAt}
                  >
                    {formatLocalizedTimestamp(item.createdAt)}
                  </time>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
