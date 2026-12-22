'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  formatPiastersToEgpString,
  formatWatchPercentBps,
  parseEarningHoldDaysInput,
  parseRefundWatchThresholdInput,
  REFUND_ERROR_CODES,
  type RefundEligibilityResponse,
  type RefundPolicySettings,
} from '@ma3afer/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import {
  checkAdminRefundEligibility,
  confirmAdminRefund,
  fetchAdminRefundPolicy,
  updateAdminRefundPolicy,
} from '@/lib/api/admin-refunds';

interface AdminRefundsWorkspaceProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type PolicyFeedback =
  | { kind: 'idle' }
  | { kind: 'saved'; message: string }
  | { kind: 'error'; message: string };

type LookupState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'result'; data: RefundEligibilityResponse };

function formatDurationMs(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${minutes}:${pad(seconds)}`;
}

export function AdminRefundsWorkspace({
  messages,
  apiBaseUrl,
}: AdminRefundsWorkspaceProps): React.JSX.Element {
  const copy = messages.refunds;
  const currency = messages.rechargeCodes.currency;

  const [policy, setPolicy] = useState<RefundPolicySettings | null | undefined>(
    undefined,
  );
  const [holdInput, setHoldInput] = useState('');
  const [thresholdInput, setThresholdInput] = useState('');
  const [holdFieldError, setHoldFieldError] = useState<string | null>(null);
  const [thresholdFieldError, setThresholdFieldError] = useState<string | null>(
    null,
  );
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyFeedback, setPolicyFeedback] = useState<PolicyFeedback>({
    kind: 'idle',
  });

  const [receiptInput, setReceiptInput] = useState('');
  const [receiptFieldError, setReceiptFieldError] = useState<string | null>(
    null,
  );
  const [confirming, setConfirming] = useState(false);
  const [lookupState, setLookupState] = useState<LookupState>({ kind: 'idle' });

  const applyPolicy = useCallback((next: RefundPolicySettings) => {
    setPolicy(next);
    setHoldInput(String(next.earningHoldDays));
    setThresholdInput(
      next.refundWatchThresholdPercent === null
        ? ''
        : String(next.refundWatchThresholdPercent),
    );
  }, []);

  const loadPolicy = useCallback(async () => {
    setPolicy(undefined);
    const result = await fetchAdminRefundPolicy(apiBaseUrl);
    if (!result.ok) {
      setPolicy(null);
      return;
    }
    applyPolicy(result.data);
  }, [apiBaseUrl, applyPolicy]);

  useEffect(() => {
    let active = true;
    void fetchAdminRefundPolicy(apiBaseUrl).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setPolicy(null);
        return;
      }
      applyPolicy(result.data);
    });
    return () => {
      active = false;
    };
  }, [apiBaseUrl, applyPolicy]);

  const runEligibilityLookup = useCallback(
    async (receipt: string) => {
      setLookupState({ kind: 'loading' });
      const result = await checkAdminRefundEligibility(receipt, apiBaseUrl);
      if (!result.ok) {
        if (result.code === REFUND_ERROR_CODES.SALE_MISMATCH) {
          setLookupState({ kind: 'error', message: copy.saleMismatch });
          return;
        }
        if (result.code === REFUND_ERROR_CODES.CONTENT_CODE_NOT_REFUNDABLE) {
          setLookupState({
            kind: 'error',
            message: result.message || copy.contentCodeError,
          });
          return;
        }
        if (
          result.status === 404 ||
          result.code === REFUND_ERROR_CODES.PURCHASE_NOT_FOUND
        ) {
          setLookupState({
            kind: 'error',
            message: result.message || copy.notFoundError,
          });
          return;
        }
        setLookupState({
          kind: 'error',
          message: result.message || copy.lookupFailedError,
        });
        return;
      }
      setLookupState({ kind: 'result', data: result.data });
    },
    [
      apiBaseUrl,
      copy.saleMismatch,
      copy.contentCodeError,
      copy.lookupFailedError,
      copy.notFoundError,
    ],
  );

  if (policy === undefined) {
    return (
      <div
        dir="rtl"
        role="status"
        aria-busy="true"
        className="rounded-2xl border border-line bg-canvas p-4 sm:p-6 text-base font-bold"
      >
        {copy.loadingPolicy}
      </div>
    );
  }

  if (policy === null) {
    return (
      <div
        dir="rtl"
        className="space-y-3 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
      >
        <p role="alert" className="text-base font-bold text-accent">
          {copy.loadPolicyFailed}
        </p>
        <Button variant="outline" onClick={() => void loadPolicy()}>
          {messages.workspace.retryCta}
        </Button>
      </div>
    );
  }

  const busy = confirming || savingPolicy || lookupState.kind === 'loading';

  async function handleConfirmRefund() {
    if (busy || lookupState.kind !== 'result' || !lookupState.data.eligible)
      return;
    setConfirming(true);
    const result = await confirmAdminRefund(
      lookupState.data.purchase.id,
      apiBaseUrl,
    );
    setConfirming(false);
    if (result.ok) {
      setLookupState({ kind: 'result', data: result.data });
    } else if (result.status === 409) {
      await runEligibilityLookup(lookupState.data.purchase.id);
    } else {
      setLookupState({ kind: 'error', message: copy.confirmFailed });
    }
  }

  async function handleSavePolicy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setPolicyFeedback({ kind: 'idle' });

    const parsedHold = parseEarningHoldDaysInput(holdInput);
    const parsedThreshold = parseRefundWatchThresholdInput(thresholdInput);

    let nextHoldError: string | null = null;
    if (!parsedHold.ok) {
      if (parsedHold.reason === 'empty') {
        nextHoldError = copy.invalidHoldEmpty;
      } else if (parsedHold.reason === 'below_minimum') {
        nextHoldError = copy.invalidHoldMin;
      } else if (parsedHold.reason === 'above_maximum') {
        nextHoldError = copy.invalidHoldMax;
      } else {
        nextHoldError = copy.invalidHoldFormat;
      }
    }

    let nextThresholdError: string | null = null;
    if (!parsedThreshold.ok) {
      nextThresholdError =
        parsedThreshold.reason === 'out_of_range'
          ? copy.invalidThresholdRange
          : copy.invalidThresholdFormat;
    }

    setHoldFieldError(nextHoldError);
    setThresholdFieldError(nextThresholdError);
    if (!parsedHold.ok || !parsedThreshold.ok) {
      return;
    }

    setSavingPolicy(true);
    const result = await updateAdminRefundPolicy(
      {
        earningHoldDays: parsedHold.days,
        refundWatchThresholdPercent: parsedThreshold.percent,
      },
      apiBaseUrl,
    );
    setSavingPolicy(false);

    if (!result.ok) {
      setPolicyFeedback({
        kind: 'error',
        message: result.message || copy.policySaveFailed,
      });
      return;
    }

    applyPolicy(result.data);
    setPolicyFeedback({ kind: 'saved', message: copy.policySaved });

    if (lookupState.kind === 'result') {
      void runEligibilityLookup(receiptInput.trim());
    }
  }

  async function handleCheckEligibility(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const trimmed = receiptInput.trim();
    if (!trimmed) {
      setReceiptFieldError(copy.emptyReceiptError);
      return;
    }
    setReceiptFieldError(null);
    await runEligibilityLookup(trimmed);
  }

  const thresholdUnconfigured = policy.refundWatchThresholdPercent === null;

  return (
    <div dir="rtl" className="space-y-6">
      <section
        aria-labelledby="admin-refund-policy-heading"
        className="space-y-5 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
      >
        <div>
          <h2
            id="admin-refund-policy-heading"
            className="text-xl font-extrabold after:mt-3 after:block after:h-1 after:w-10 after:rounded-full after:bg-brand"
          >
            {copy.policyHeading}
          </h2>
          <p className="mt-2 max-w-[65ch] text-base leading-loose text-muted">
            {copy.policyHint}
          </p>
        </div>

        <dl className="grid gap-4 rounded-xl border border-line bg-subtle p-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-bold text-muted">
              {copy.currentHoldLabel}
            </dt>
            <dd className="mt-1 text-lg font-extrabold tabular-nums">
              {policy.earningHoldDays} {copy.daysUnit}
            </dd>
            <p className="mt-1 text-xs text-muted">{copy.defaultHoldNote}</p>
          </div>
          <div>
            <dt className="text-xs font-bold text-muted">
              {copy.currentThresholdLabel}
            </dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2 text-lg font-extrabold">
              {thresholdUnconfigured ? (
                <>
                  <span>{copy.unconfiguredThresholdValue}</span>
                  <Badge variant="accent">
                    {copy.thresholdUnconfiguredBadge}
                  </Badge>
                </>
              ) : (
                <>
                  <bdi dir="ltr" className="tabular-nums">
                    &lt; {policy.refundWatchThresholdPercent}%
                  </bdi>
                  <Badge variant="default">
                    {copy.thresholdConfiguredBadge}
                  </Badge>
                </>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-muted">
              {copy.refundWindowLabel}
            </dt>
            <dd className="mt-1 text-base font-extrabold">
              {copy.refundWindowValue}
            </dd>
          </div>
        </dl>

        {thresholdUnconfigured ? (
          <div
            role="status"
            className="rounded-xl border border-transparent bg-tint px-4 py-3 text-sm font-bold text-accent"
          >
            {copy.thresholdUnconfiguredNotice}
          </div>
        ) : null}

        <form
          aria-busy={savingPolicy}
          className="space-y-4"
          onSubmit={handleSavePolicy}
        >
          <fieldset
            disabled={savingPolicy}
            className="grid min-w-0 gap-4 sm:grid-cols-2"
          >
            <div>
              <label
                htmlFor="refund-earning-hold-days"
                className="block text-sm font-bold"
              >
                {copy.holdInputLabel}
              </label>
              <input
                id="refund-earning-hold-days"
                name="earningHoldDays"
                dir="ltr"
                inputMode="numeric"
                className="studio-field mt-2 tabular-nums"
                value={holdInput}
                onChange={(event) => {
                  setHoldInput(event.target.value);
                  setHoldFieldError(null);
                  setPolicyFeedback({ kind: 'idle' });
                }}
                aria-invalid={holdFieldError !== null}
                aria-describedby={
                  holdFieldError
                    ? 'refund-earning-hold-days-error'
                    : 'refund-earning-hold-days-hint'
                }
              />
              <p
                id="refund-earning-hold-days-hint"
                className="mt-1.5 text-xs text-muted"
              >
                {copy.holdInputHint}
              </p>
              {holdFieldError ? (
                <p
                  role="alert"
                  id="refund-earning-hold-days-error"
                  className="mt-2 text-sm font-bold text-accent"
                >
                  {holdFieldError}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="refund-watch-threshold-percent"
                className="block text-sm font-bold"
              >
                {copy.thresholdInputLabel}
              </label>
              <input
                id="refund-watch-threshold-percent"
                name="refundWatchThresholdPercent"
                dir="ltr"
                inputMode="numeric"
                placeholder={copy.thresholdInputPlaceholder}
                className="studio-field mt-2 tabular-nums"
                value={thresholdInput}
                onChange={(event) => {
                  setThresholdInput(event.target.value);
                  setThresholdFieldError(null);
                  setPolicyFeedback({ kind: 'idle' });
                }}
                aria-invalid={thresholdFieldError !== null}
                aria-describedby={
                  thresholdFieldError
                    ? 'refund-watch-threshold-percent-error'
                    : 'refund-watch-threshold-percent-hint'
                }
              />
              <p
                id="refund-watch-threshold-percent-hint"
                className="mt-1.5 text-xs text-muted"
              >
                {copy.thresholdInputHint}
              </p>
              {thresholdFieldError ? (
                <p
                  role="alert"
                  id="refund-watch-threshold-percent-error"
                  className="mt-2 text-sm font-bold text-accent"
                >
                  {thresholdFieldError}
                </p>
              ) : null}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy}>
              {savingPolicy ? copy.savingPolicy : copy.savePolicy}
            </Button>
            {policyFeedback.kind === 'saved' ? (
              <p role="status" className="text-sm font-bold">
                {policyFeedback.message}
              </p>
            ) : null}
            {policyFeedback.kind === 'error' ? (
              <p role="alert" className="text-sm font-bold text-accent">
                {policyFeedback.message}
              </p>
            ) : null}
          </div>
        </form>
      </section>

      <section
        aria-labelledby="admin-refund-lookup-heading"
        className="space-y-5 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
      >
        <div>
          <h2
            id="admin-refund-lookup-heading"
            className="text-xl font-extrabold after:mt-3 after:block after:h-1 after:w-10 after:rounded-full after:bg-brand"
          >
            {copy.lookupHeading}
          </h2>
          <p className="mt-2 max-w-[65ch] text-base leading-loose text-muted">
            {copy.lookupHint}
          </p>
        </div>

        <form
          aria-busy={lookupState.kind === 'loading'}
          className="space-y-3"
          onSubmit={handleCheckEligibility}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="refund-receipt-input"
                className="block text-sm font-bold"
              >
                {copy.receiptLabel}
              </label>
              <input
                id="refund-receipt-input"
                name="receipt"
                dir="ltr"
                placeholder={copy.receiptPlaceholder}
                className="studio-field mt-2 tabular-nums"
                disabled={busy}
                value={receiptInput}
                onChange={(event) => {
                  setReceiptInput(event.target.value);
                  setLookupState({ kind: 'idle' });
                  setReceiptFieldError(null);
                }}
                aria-invalid={receiptFieldError !== null}
                aria-describedby={
                  receiptFieldError ? 'refund-receipt-input-error' : undefined
                }
              />
            </div>
            <Button type="submit" disabled={busy}>
              {lookupState.kind === 'loading' ? copy.checking : copy.checkCta}
            </Button>
          </div>
          {receiptFieldError ? (
            <p
              role="alert"
              id="refund-receipt-input-error"
              className="text-sm font-bold text-accent"
            >
              {receiptFieldError}
            </p>
          ) : null}
          <p className="text-xs text-muted">{copy.readOnlyNote}</p>
        </form>

        {lookupState.kind === 'error' ? (
          <div
            role="alert"
            className="rounded-xl border border-transparent bg-tint p-4 text-sm font-bold text-accent"
          >
            {lookupState.message}
          </div>
        ) : null}

        {lookupState.kind === 'result' ? (
          <RefundEligibilityResultCard
            result={lookupState.data}
            onConfirm={handleConfirmRefund}
            confirming={confirming}
            disabled={busy}
            copy={copy}
            currency={currency}
          />
        ) : null}

        <div className="rounded-xl border border-line bg-subtle p-4 text-sm leading-relaxed text-muted">
          <p className="font-extrabold text-ink">{copy.coverageRulesHeading}</p>
          <p className="mt-1">{copy.coverageRulesBody}</p>
        </div>
      </section>
    </div>
  );
}

function RefundEligibilityResultCard({
  result,
  confirming,
  disabled,
  onConfirm,
  copy,
  currency,
}: {
  result: RefundEligibilityResponse;
  confirming: boolean;
  disabled: boolean;
  onConfirm: () => void;
  copy: AppMessages['refunds'];
  currency: string;
}): React.JSX.Element {
  const { purchase, student, teacher, target, policy, watchCoverage } = result;
  const secondaryReasons = result.ineligibilityReasons.slice(1);

  return (
    <div
      aria-live="polite"
      className="space-y-5 rounded-2xl border border-line bg-subtle p-4 sm:p-5"
    >
      {result.refund ? (
        <div
          role="status"
          className="space-y-1 rounded-xl border border-line bg-canvas p-4"
        >
          <p className="font-extrabold">{copy.refunded}</p>
          <p className="text-sm">
            {copy.refundReceipt} ·{' '}
            <time dateTime={result.refund.refundedAt}>
              {formatLocalizedTimestamp(result.refund.refundedAt)}
            </time>
          </p>
          <bdi dir="ltr" className="block wrap-anywhere text-xs text-muted">
            {result.refund.transactionId}
          </bdi>
        </div>
      ) : (
        <div
          role="status"
          className={
            result.eligible
              ? 'space-y-2 rounded-xl border border-line bg-canvas p-4'
              : 'space-y-2 rounded-xl border border-transparent bg-tint p-4 text-accent'
          }
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={result.eligible ? 'default' : 'accent'}>
              {result.eligible ? copy.eligibleBadge : copy.ineligibleBadge}
            </Badge>
            <span className="text-base font-extrabold">
              {result.eligible ? copy.eligibleSummary : copy.ineligibleSummary}
            </span>
          </div>
          <p className="text-sm font-bold">{copy.reasons[result.reasonCode]}</p>
          {secondaryReasons.length > 0 ? (
            <div className="pt-1">
              <p className="text-xs font-bold">
                {copy.additionalReasonsHeading}
              </p>
              <ul className="mt-1 list-disc space-y-1 ps-5 text-sm">
                {secondaryReasons.map((reason) => (
                  <li key={reason}>{copy.reasons[reason]}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-xs font-bold text-muted">
            {copy.originalPriceLabel}
          </dt>
          <dd className="mt-1 text-lg font-extrabold tabular-nums">
            <bdi dir="ltr">
              {formatPiastersToEgpString(purchase.pricePiasters)}
            </bdi>{' '}
            {currency}
          </dd>
        </div>

        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-xs font-bold text-muted">
            {copy.watchPercentageLabel}
          </dt>
          <dd className="mt-1 text-lg font-extrabold tabular-nums">
            {watchCoverage.coverageDeterminable &&
            watchCoverage.watchedPercentBps !== null ? (
              <bdi dir="ltr">
                {formatWatchPercentBps(watchCoverage.watchedPercentBps)}%
              </bdi>
            ) : (
              <span className="text-sm text-accent">
                {copy.indeterminateWatchLabel}
              </span>
            )}
          </dd>
          <p className="mt-1 text-xs text-muted">
            {copy.watchThresholdLabel}:{' '}
            {policy.refundWatchThresholdPercent !== null ? (
              <bdi dir="ltr" className="font-bold tabular-nums">
                &lt; {policy.refundWatchThresholdPercent}%
              </bdi>
            ) : (
              <span className="font-bold text-accent">
                {copy.unconfiguredThresholdValue}
              </span>
            )}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-xs font-bold text-muted">{copy.targetLabel}</dt>
          <dd className="mt-1 flex flex-wrap items-center gap-2 text-base font-extrabold">
            <Badge variant="accent">{copy.targetTypes[target.type]}</Badge>
            <span className="wrap-anywhere">{target.title}</span>
          </dd>
          <p className="mt-1 text-xs text-muted wrap-anywhere">
            {copy.courseLabel}: {target.courseTitle}
          </p>
          {target.type === 'PACKAGE' ? (
            <p className="mt-1 text-xs text-muted tabular-nums">
              {copy.liveLecturesLabel}: {target.lectureCount}
            </p>
          ) : null}
        </div>

        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-xs font-bold text-muted">
            {copy.purchaseTimeLabel}
          </dt>
          <dd className="mt-1 text-sm font-bold">
            <time dateTime={purchase.purchasedAt}>
              {formatLocalizedTimestamp(purchase.purchasedAt)}
            </time>
          </dd>
          <p className="mt-1 text-xs text-muted">
            {copy.windowEndsLabel}:{' '}
            <time dateTime={purchase.refundWindowEndsAt}>
              {formatLocalizedTimestamp(purchase.refundWindowEndsAt)}
            </time>
          </p>
        </div>

        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-xs font-bold text-muted">
            {copy.purchaseStatusLabel}
          </dt>
          <dd className="mt-1 text-sm font-bold">
            {purchase.status === 'COMPLETED'
              ? copy.statusCompleted
              : copy.statusRefunded}
          </dd>
          <p className="mt-1 text-xs text-muted">
            {copy.earningStatusLabel}:{' '}
            <span className="font-bold text-ink">
              {purchase.status === 'REFUNDED'
                ? copy.earningReversed
                : purchase.earningSettled
                  ? copy.earningSettled
                  : copy.earningPending}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-xs font-bold text-muted">{copy.studentLabel}</dt>
          <dd className="mt-1 text-sm font-bold wrap-anywhere">
            {student.fullNameAr}
          </dd>
          <p className="mt-1 text-xs text-muted wrap-anywhere">
            {copy.teacherLabel}:{' '}
            {teacher.displayName || teacher.email || teacher.id}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-canvas p-3">
          <dt className="text-xs font-bold text-muted">
            {copy.videosCountLabel}
          </dt>
          <dd className="mt-1 text-sm font-bold tabular-nums">
            {watchCoverage.videoCount}
          </dd>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {copy.watchedDurationLabel}:{' '}
            <bdi dir="ltr">
              {formatDurationMs(watchCoverage.watchedMs)} /{' '}
              {formatDurationMs(watchCoverage.knownDurationMs)}
            </bdi>
          </p>
        </div>

        <div className="rounded-xl border border-line bg-canvas p-3 sm:col-span-2">
          <dt className="text-xs font-bold text-muted">
            {copy.receiptIdLabel}
          </dt>
          <dd className="mt-1 text-xs font-bold text-muted">
            <bdi dir="ltr" className="wrap-anywhere tabular-nums">
              {purchase.receiptTransactionId}
            </bdi>
          </dd>
        </div>
      </dl>

      {watchCoverage.hasOverlappingAccess ? (
        <p className="rounded-xl border border-line bg-canvas px-4 py-3 text-sm font-bold">
          {copy.overlapNoticePrefix} {watchCoverage.overlappingLectureCount}{' '}
          {copy.overlapNoticeSuffix}
        </p>
      ) : null}

      {watchCoverage.missingDurationVideoCount > 0 ? (
        <p className="rounded-xl border border-transparent bg-tint px-4 py-3 text-sm font-bold text-accent">
          {copy.missingDurationNoticePrefix}{' '}
          {watchCoverage.missingDurationVideoCount}{' '}
          {copy.missingDurationNoticeSuffix}
        </p>
      ) : null}

      {result.eligible && (
        <section
          dir="rtl"
          aria-label={copy.confirmRefund}
          className="space-y-3 rounded-xl border border-line bg-canvas p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 wrap-anywhere">
              <p className="font-extrabold">{student.fullNameAr}</p>
              <bdi dir="ltr" className="text-sm text-muted">
                {student.email ?? student.id}
              </bdi>
              <p className="mt-1 font-bold">
                {copy.targetTypes[target.type]} · {target.recordedTitle}
              </p>
            </div>
            <strong className="text-xl tabular-nums">
              <bdi dir="ltr">
                {formatPiastersToEgpString(purchase.pricePiasters)}
              </bdi>{' '}
              {currency}
            </strong>
          </div>
          <p className="text-sm leading-relaxed text-muted">
            {copy.refundNotice}
          </p>
          <Button disabled={disabled} onClick={onConfirm}>
            {confirming ? copy.confirming : copy.confirmRefund}
          </Button>
        </section>
      )}
    </div>
  );
}
