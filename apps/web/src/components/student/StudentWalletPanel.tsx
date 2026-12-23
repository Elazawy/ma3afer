'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import {
  formatPiastersToEgpString,
  MAX_RECHARGE_CODE_LENGTH,
  type Piasters,
  type StudentWallet,
  type StudentProfile,
} from '@ma3afer/shared';
import { ChevronDown, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import {
  currentAccess,
  fetchStudentWallet,
  nextAccessExpiry,
  redeemRechargeCode,
} from '@/lib/api/wallet';
import { useAccessRefresh } from './use-access-refresh';
import { AccessDeadline } from './AccessDeadline';
import { OnlineTopUps } from './OnlineTopUps';
import { VerifiedPhoneAction } from './VerifiedPhoneAction';

function amount(piasters: Piasters, signed = false) {
  const sign = piasters < 0 ? '-' : signed ? '+' : '';
  return (
    <bdi dir="ltr" className="tabular-nums">
      {sign}
      {formatPiastersToEgpString(Math.abs(piasters))}
    </bdi>
  );
}

export interface WalletProps {
  messages: AppMessages;
  apiBaseUrl?: string;
  profile: Pick<StudentProfile, 'id' | 'phone' | 'phoneVerified'>;
  onPhoneVerified?: (phone: string) => void;
}

function RechargeCodeForm({
  messages,
  apiBaseUrl,
  profile,
  onPhoneVerified,
  onRedeemed,
  onRefresh,
}: WalletProps & {
  onRedeemed: (wallet: StudentWallet) => void;
  onRefresh: () => void;
}) {
  const copy = messages.studentHome.wallet;
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<
    'idle' | 'pending' | 'success' | { error: string; canRefresh: boolean }
  >('idle');
  const busy = status === 'pending';

  async function redeem() {
    setStatus('pending');
    const result = await redeemRechargeCode(code, apiBaseUrl);
    if (result.ok) {
      setCode('');
      setStatus('success');
      onRedeemed(result.data);
    } else {
      const messagesByCode: Record<string, string> = {
        INVALID_RECHARGE_CODE: copy.invalidCode,
        RECHARGE_CODE_REDEEMED: copy.usedCode,
        RECHARGE_CODE_EXPIRED: copy.expiredCode,
        RECHARGE_CODE_REVOKED: copy.revokedCode,
        VERIFIED_PHONE_REQUIRED: copy.verificationRequired,
      };
      setStatus({
        error: messagesByCode[result.code ?? ''] ?? copy.redeemError,
        canRefresh:
          result.status === 0 ||
          result.status >= 500 ||
          result.code === 'RECHARGE_CODE_REDEEMED',
      });
    }
  }

  return (
    <div className="space-y-2 pb-5">
      <VerifiedPhoneAction
        onPhoneVerified={onPhoneVerified}
        messages={messages}
        profile={profile}
        apiBaseUrl={apiBaseUrl}
        disabled={busy || !code.trim()}
        onContinue={() => void redeem()}
        fields={
          <label className="min-w-0 flex-[2_1_16rem] text-sm font-bold">
            {copy.rechargeCode}
            <input
              className="studio-field mt-1.5 uppercase"
              dir="ltr"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              maxLength={MAX_RECHARGE_CODE_LENGTH}
              value={code}
              disabled={busy}
              onChange={(event) => {
                setCode(event.target.value);
                setStatus('idle');
              }}
            />
          </label>
        }
      >
        {busy ? copy.redeeming : copy.redeem}
      </VerifiedPhoneAction>
      {typeof status === 'object' && (
        <p role="alert" className="text-sm font-bold text-accent">
          {status.error}
        </p>
      )}
      {typeof status === 'object' && status.canRefresh && (
        <Button variant="outline" size="sm" onClick={onRefresh}>
          {copy.refresh}
        </Button>
      )}
      {status === 'success' && (
        <p role="status" className="text-sm font-bold">
          {copy.redeemed}
        </p>
      )}
    </div>
  );
}

export function StudentWalletPanel(
  props: WalletProps & { onWalletChange?: () => void },
) {
  const { messages, apiBaseUrl } = props;
  const copy = messages.studentHome.wallet;
  const [attempt, setAttempt] = useState(0);
  const [wallet, setWallet] = useState<StudentWallet | 'loading' | 'error'>(
    'loading',
  );
  useAccessRefresh(
    typeof wallet === 'object' ? nextAccessExpiry(wallet) : undefined,
    refresh,
  );
  const purchaseCopy = messages.publicCourse.purchase;
  const receipts = new Map(
    typeof wallet === 'object'
      ? wallet.topUps
          ?.filter((row) => row.status === 'PAID')
          .map((row) => [row.transactionId, row.method])
      : [],
  );
  const onReload = useEffectEvent(() => props.onWalletChange?.());

  useEffect(() => {
    if (typeof wallet !== 'object') return;
    function revealActivity() {
      if (window.location.hash !== '#wallet-activity') return;
      const activity =
        document.querySelector<HTMLDetailsElement>('#wallet-activity');
      if (activity) {
        activity.open = true;
        activity.scrollIntoView();
      }
    }
    revealActivity();
    window.addEventListener('hashchange', revealActivity);
    return () => window.removeEventListener('hashchange', revealActivity);
  }, [wallet]);

  function refresh() {
    setWallet('loading');
    setAttempt((value) => value + 1);
  }

  useEffect(() => {
    let active = true;
    void fetchStudentWallet(apiBaseUrl).then(
      (data) => {
        if (!active) return;
        setWallet(data);
        if (attempt > 0) onReload();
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
      dir="rtl"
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
          <Button variant="outline" onClick={refresh}>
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
          <OnlineTopUps
            {...props}
            methods={wallet.topUpMethods ?? []}
            topUps={wallet.topUps}
            onRefresh={refresh}
            onStarted={(row) =>
              setWallet((current) =>
                typeof current === 'object'
                  ? { ...current, topUps: [row, ...(current.topUps ?? [])] }
                  : current,
              )
            }
          />
          <RechargeCodeForm
            {...props}
            onRedeemed={(data) => {
              setWallet(data);
              props.onWalletChange?.();
            }}
            onRefresh={refresh}
          />
          <details
            id="wallet-activity"
            onToggle={(event) => {
              if (
                !event.currentTarget.open &&
                window.location.hash === '#wallet-activity'
              ) {
                window.history.replaceState(
                  window.history.state,
                  '',
                  window.location.pathname + window.location.search,
                );
              }
            }}
            key={wallet.activity[0]?.transactionId}
            open
            className="group border-t border-line"
          >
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
                {wallet.activity.map((entry) => {
                  const method = receipts.get(entry.transactionId);
                  const purchase = entry.purchase;
                  const isPackage = purchase?.packageId !== undefined;
                  const accessible =
                    purchase && currentAccess(wallet, purchase);
                  return (
                    <li
                      key={entry.transactionId}
                      className="flex flex-wrap items-center justify-between gap-2 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-bold wrap-anywhere">
                          {entry.refundOfTransactionId &&
                            messages.refunds.refundDescription + ' '}
                          {purchase &&
                            (isPackage
                              ? purchaseCopy.packageDescription
                              : purchaseCopy.description) + ' '}
                          {method
                            ? copy.online.description
                            : entry.descriptionAr}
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
                      {(purchase ||
                        entry.refundOfTransactionId ||
                        entry.topUpMethod === 'RECHARGE_CODE' ||
                        method) && (
                        <div className="w-full rounded-xl bg-subtle px-3 py-2 text-sm">
                          <p className="font-bold">
                            {purchase
                              ? purchaseCopy.receipt
                              : entry.refundOfTransactionId
                                ? messages.refunds.refundReceipt
                                : copy.receipt}
                          </p>
                          {purchase?.status === 'REFUNDED' && (
                            <p>{messages.refunds.refunded}</p>
                          )}
                          {entry.refundOfTransactionId && (
                            <p className="text-xs text-muted">
                              {messages.refunds.originalReceipt}{' '}
                              <bdi
                                dir="ltr"
                                className="block wrap-anywhere tabular-nums"
                              >
                                {entry.refundOfTransactionId}
                              </bdi>
                            </p>
                          )}
                          {accessible && (
                            <p>
                              {isPackage
                                ? purchaseCopy.packageAccess
                                : purchaseCopy.access}
                            </p>
                          )}
                          {accessible && (
                            <AccessDeadline
                              expiresAt={accessible.expiresAt}
                              messages={messages}
                            />
                          )}
                          {method && (
                            <p>
                              {copy.online.methods[method]} ·{' '}
                              <span>{copy.online.status.PAID}</span>
                            </p>
                          )}
                          <p className="text-xs text-muted">
                            {copy.transactionId}{' '}
                            <bdi
                              className="block wrap-anywhere tabular-nums"
                              dir="ltr"
                            >
                              {entry.transactionId}
                            </bdi>
                          </p>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </details>
        </>
      )}
    </section>
  );
}
