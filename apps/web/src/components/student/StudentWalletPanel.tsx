'use client';

import { useEffect, useState } from 'react';
import {
  formatPiastersToEgpString,
  type Piasters,
  type StudentWallet,
} from '@ma3afer/shared';
import { ChevronDown, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { fetchStudentWallet } from '@/lib/api/wallet';

function amount(piasters: Piasters, signed = false) {
  const sign = piasters < 0 ? '-' : signed ? '+' : '';
  return (
    <bdi dir="ltr" className="tabular-nums">
      {sign}
      {formatPiastersToEgpString(Math.abs(piasters))}
    </bdi>
  );
}

export function StudentWalletPanel({
  messages,
  apiBaseUrl,
}: {
  messages: AppMessages;
  apiBaseUrl?: string;
}) {
  const copy = messages.studentHome.wallet;
  const [attempt, setAttempt] = useState(0);
  const [wallet, setWallet] = useState<StudentWallet | 'loading' | 'error'>(
    'loading',
  );
  useEffect(() => {
    let active = true;
    void fetchStudentWallet(apiBaseUrl).then(
      (data) => {
        if (active) setWallet(data);
      },
      () => {
        if (active) setWallet('error');
      },
    );
    return () => {
      active = false;
    };
  }, [apiBaseUrl, attempt]);

  return (
    <section
      aria-labelledby="wallet-heading"
      className="rounded-2xl border border-line bg-canvas px-4 sm:px-5"
    >
      <h2
        id="wallet-heading"
        className="studio-title pt-5 text-lg font-extrabold"
      >
        <span className="flex items-center gap-2">
          <Wallet className="size-5" aria-hidden="true" />
          {copy.heading}
        </span>
      </h2>
      {wallet === 'loading' ? (
        <p role="status" className="py-5 text-muted">
          {copy.loading}
        </p>
      ) : wallet === 'error' ? (
        <div className="space-y-3 py-5">
          <p role="alert" className="font-bold text-accent">
            {copy.loadError}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setWallet('loading');
              setAttempt((value) => value + 1);
            }}
          >
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2 py-5">
            <span className="font-semibold text-muted">{copy.balance}</span>
            <strong className="text-2xl font-extrabold sm:text-3xl">
              {amount(wallet.balancePiasters)}{' '}
              <span className="text-base">{copy.currency}</span>
            </strong>
          </div>
          <details open className="group border-t border-line">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold hover:text-accent [&::-webkit-details-marker]:hidden">
              {copy.activity}
              <ChevronDown
                aria-hidden="true"
                className="size-4 group-open:rotate-180"
              />
            </summary>
            {wallet.activity.length === 0 ? (
              <p className="pb-5 text-base text-muted">{copy.empty}</p>
            ) : (
              <ol className="max-h-80 divide-y divide-line overflow-y-auto">
                {wallet.activity.map((entry) => (
                  <li
                    key={entry.transactionId}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold wrap-anywhere">
                        {entry.descriptionAr}
                      </p>
                      <time
                        className="text-xs text-muted"
                        dateTime={entry.postedAt}
                      >
                        {formatLocalizedTimestamp(entry.postedAt)}
                      </time>
                    </div>
                    <strong className="tabular-nums">
                      {amount(entry.amountPiasters, true)}{' '}
                      <span className="text-sm">{copy.currency}</span>
                    </strong>
                  </li>
                ))}
              </ol>
            )}
          </details>
        </>
      )}
    </section>
  );
}
