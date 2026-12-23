'use client';

import { useRef, useState } from 'react';
import {
  asPiasters,
  formatPiastersToEgpString,
  parseEgpInputToPiasters,
  type WalletTopUp,
} from '@ma3afer/shared';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp } from '@/i18n';
import { fetchStudentWallet, startTopUp } from '@/lib/api/wallet';
import type { WalletProps } from './StudentWalletPanel';
import { VerifiedPhoneAction } from './VerifiedPhoneAction';

interface Props extends WalletProps {
  methods: WalletTopUp['method'][];
  topUps?: WalletTopUp[];
  onStarted: (row: WalletTopUp) => void;
  onRefresh: () => void;
}

export function OnlineTopUps({
  messages,
  apiBaseUrl,
  profile,
  onPhoneVerified,
  methods,
  topUps = [],
  onStarted,
  onRefresh,
}: Props) {
  const wallet = messages.studentHome.wallet;
  const copy = wallet.online;
  const panel = useRef<HTMLDivElement>(null);
  const [verifyId, setVerifyId] = useState<string>();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<WalletTopUp['method']>(
    methods[0] ?? 'CARD',
  );
  const [status, setStatus] = useState<'idle' | 'busy' | 'error'>('idle');
  const busy = status === 'busy';
  const price = parseEgpInputToPiasters(amount);
  const attempts = topUps.filter((row) => row.status !== 'PAID');

  if (!methods.length && !attempts.length) return null;

  async function continueCheckout(id: string) {
    if (busy) return;
    setStatus('busy');
    try {
      // The phone may have been released while this Wallet was open.
      const wallet = await fetchStudentWallet(apiBaseUrl);
      if (!panel.current) return;
      const current = wallet.topUps?.find((row) => row.id === id);
      if (current?.status !== 'PENDING') return onRefresh();
      if (current.checkoutUrl) {
        location.assign(current.checkoutUrl);
        return;
      }
      setVerifyId(id);
      setStatus('idle');
    } catch {
      setStatus('error');
    }
  }

  async function submit() {
    if (!price.ok || busy) return;
    setStatus('busy');
    const result = await startTopUp(
      { method, amountPiasters: asPiasters(price.piasters) },
      apiBaseUrl,
    );
    if (!result.ok) {
      setStatus('error');
      return;
    }
    setStatus('idle');
    setAmount('');
    onStarted(result.data);
  }

  return (
    <div ref={panel} className="mb-5 space-y-3 border-b border-line pb-5">
      {methods.length > 0 && (
        <VerifiedPhoneAction
          onPhoneVerified={onPhoneVerified}
          messages={messages}
          apiBaseUrl={apiBaseUrl}
          profile={profile}
          disabled={busy || !price.ok}
          onContinue={() => void submit()}
          fields={
            <>
              <label className="min-w-0 flex-[1_1_8rem] text-sm font-bold">
                {copy.amount}
                <input
                  dir="ltr"
                  className="studio-field mt-1.5 tabular-nums"
                  inputMode="decimal"
                  required
                  value={amount}
                  disabled={busy}
                  onChange={(e) => setAmount(e.target.value)}
                  aria-invalid={!!amount && !price.ok}
                />
              </label>
              <label className="min-w-0 flex-[2_1_12rem] text-sm font-bold">
                {copy.method}
                <select
                  className="studio-field mt-1.5"
                  value={method}
                  disabled={busy}
                  onChange={(e) =>
                    setMethod(e.target.value as WalletTopUp['method'])
                  }
                >
                  {methods.map((key) => (
                    <option key={key} value={key}>
                      {copy.methods[key]}
                    </option>
                  ))}
                </select>
              </label>
            </>
          }
        >
          {busy ? copy.starting : copy.start}
        </VerifiedPhoneAction>
      )}
      {amount && !price.ok && (
        <p className="text-sm text-accent">{copy.invalidAmount}</p>
      )}
      {status === 'error' && (
        <p role="alert" className="text-sm text-accent">
          {copy.unavailable}
        </p>
      )}
      {attempts.length > 0 && (
        <ol aria-live="polite" className="max-h-80 space-y-2 overflow-y-auto">
          {attempts.map((row) => (
            <li
              key={row.id}
              className="space-y-1 rounded-xl bg-subtle p-3 text-sm"
            >
              <div className="flex flex-wrap justify-between gap-1 font-bold">
                <span>
                  {copy.methods[row.method]} ·{' '}
                  <bdi dir="ltr">
                    {formatPiastersToEgpString(row.amountPiasters)}
                  </bdi>{' '}
                  {wallet.currency}
                </span>
                <span>{copy.status[row.status]}</span>
              </div>
              {row.status === 'PENDING' ? (
                <>
                  <p>{copy.instructions[row.method]}</p>
                  <p className="pb-2 text-xs text-muted">
                    {copy.expires}{' '}
                    <time dateTime={row.expiresAt}>
                      {formatLocalizedTimestamp(row.expiresAt)}
                    </time>
                  </p>
                  {verifyId === row.id || !row.checkoutUrl ? (
                    <VerifiedPhoneAction
                      messages={messages}
                      profile={{ ...profile, phoneVerified: false }}
                      apiBaseUrl={apiBaseUrl}
                      onPhoneVerified={onPhoneVerified}
                      onContinue={() => void continueCheckout(row.id)}
                      disabled={busy}
                    >
                      {messages.studentHome.phoneVerification.title}
                    </VerifiedPhoneAction>
                  ) : (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => void continueCheckout(row.id)}
                    >
                      {copy.continue}
                    </Button>
                  )}
                </>
              ) : (
                <time className="text-xs text-muted" dateTime={row.createdAt}>
                  {formatLocalizedTimestamp(row.createdAt)}
                </time>
              )}
            </li>
          ))}
        </ol>
      )}
      {(status === 'error' ||
        attempts.some((row) => row.status === 'PENDING')) && (
        <Button variant="outline" size="sm" disabled={busy} onClick={onRefresh}>
          {wallet.refresh}
        </Button>
      )}
    </div>
  );
}
