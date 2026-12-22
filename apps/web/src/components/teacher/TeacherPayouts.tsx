import { useEffect, useEffectEvent, useState, type FormEvent } from 'react';
import {
  isEligiblePayoutAmount,
  PAYOUT_METHODS,
  payoutAnchor,
  parseEgpInputToPiasters,
  submitPayoutSchema,
  type SubmitPayout,
  formatPiastersToEgpString,
  type TeacherEarnings,
} from '@ma3afer/shared';
import { Banknote } from 'lucide-react';
import { PayoutSummary } from '@/components/PayoutSummary';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { submitPayout } from '@/lib/api/payouts';

export function TeacherPayouts({
  messages,
  earnings,
  teacherId,
  apiBaseUrl,
  onRefresh,
}: {
  messages: AppMessages;
  earnings: TeacherEarnings;
  teacherId: string;
  apiBaseUrl?: string;
  onRefresh: () => void;
}) {
  const copy = messages.payouts;
  const {
    minimumPayoutPiasters: minimum,
    requestedPiasters,
    spendablePiasters,
  } = earnings;
  const [review, setReview] = useState<SubmitPayout | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'invalid' | 'retry' | 'changed' | null>(
    null,
  );

  const refreshHistory = useEffectEvent(onRefresh);
  useEffect(() => {
    function revealRequest(event?: HashChangeEvent) {
      if (!window.location.hash.startsWith('#payout-')) return;
      const request = earnings.payoutRequests.find(
        ({ id }) => '#' + payoutAnchor(id) === window.location.hash,
      );
      // The inbox can be newer than the dashboard. Refresh only on navigation
      // so a missing or foreign request cannot cause repeated reloads.
      if (
        event &&
        (!request ||
          request.status === 'REQUESTED' ||
          request.status === 'APPROVED')
      ) {
        refreshHistory();
        return;
      }
      if (!request) return;
      const item = document.getElementById(payoutAnchor(request.id));
      item?.focus();
      item?.scrollIntoView({ block: 'center' });
    }
    revealRequest();
    window.addEventListener('hashchange', revealRequest);
    return () => window.removeEventListener('hashchange', revealRequest);
  }, [earnings.payoutRequests]);

  function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (review || busy || minimum === null) return;
    const form = new FormData(event.currentTarget);
    const amount = parseEgpInputToPiasters(String(form.get('amount')));
    const input = submitPayoutSchema.safeParse({
      teacherId,
      requestId: crypto.randomUUID(),
      amountPiasters: amount.ok ? amount.piasters : null,
      method: form.get('method'),
      minimumPayoutPiasters: minimum,
      spendablePiasters,
    });
    if (!input.success || !isEligiblePayoutAmount(input.data)) {
      setError('invalid');
      return;
    }
    setReview(input.data);
    setError(null);
  }

  async function confirm() {
    if (!review || busy) return;
    setBusy(true);
    const result = await submitPayout(review, apiBaseUrl);
    if (result.ok) {
      onRefresh();
      return;
    }
    setBusy(false);
    setError(result.status === 0 || result.status >= 500 ? 'retry' : 'changed');
  }

  const figures = [
    [copy.spendable, spendablePiasters],
    [copy.reserved, requestedPiasters],
    [copy.minimum, minimum],
  ] as const;
  function money(value: number) {
    return (
      <bdi className="tabular-nums">
        {value < 0 ? '-' : ''}
        {formatPiastersToEgpString(Math.abs(value))}{' '}
        {messages.rechargeCodes.currency}
      </bdi>
    );
  }
  return (
    <section
      dir="rtl"
      aria-labelledby="payout-heading"
      className="min-w-0 space-y-4 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
    >
      <h2
        id="payout-heading"
        className="flex items-center gap-2 text-xl font-extrabold"
      >
        <Banknote className="size-5" aria-hidden="true" />
        {copy.heading}
      </h2>
      <dl className="grid gap-3 rounded-xl bg-subtle p-4 sm:grid-cols-3">
        {figures.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-wrap items-center justify-between gap-1 sm:block"
          >
            <dt className="text-sm font-semibold text-muted">{label}</dt>
            <dd className="font-extrabold sm:mt-1">
              {value === null ? copy.unset : money(value)}
            </dd>
          </div>
        ))}
      </dl>
      {minimum === null ? (
        <p>{copy.unconfigured}</p>
      ) : spendablePiasters < minimum ? (
        <p>{copy.below}</p>
      ) : (
        <form className="space-y-4" onSubmit={preview}>
          <fieldset
            disabled={!!review}
            className={review ? 'hidden' : 'grid min-w-0 gap-3 sm:grid-cols-2'}
          >
            <label className="space-y-2 font-bold">
              {copy.amount}
              <input
                name="amount"
                className="studio-field"
                required
                inputMode="decimal"
                dir="ltr"
              />
            </label>
            <label className="space-y-2 font-bold">
              {copy.method}
              <select
                name="method"
                className="studio-field"
                required
                defaultValue=""
              >
                <option value="">{copy.choose}</option>
                {PAYOUT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {copy.methods[method]}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
          {review && (
            <div className="space-y-2">
              <p className="text-lg font-extrabold">
                {money(review.amountPiasters)} · {copy.methods[review.method]}
              </p>
              <p className="text-sm leading-loose">{copy.manual}</p>
            </div>
          )}
          {error && <p role="alert">{copy[error]}</p>}
          <div className="flex flex-wrap gap-2">
            {!review ? (
              <Button type="submit">{copy.review}</Button>
            ) : (
              <>
                {error !== 'changed' && (
                  <Button disabled={busy} onClick={confirm}>
                    {copy.confirm}
                  </Button>
                )}
                {error ? (
                  <Button variant="outline" disabled={busy} onClick={onRefresh}>
                    {copy.refresh}
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => setReview(null)}
                  >
                    {copy.edit}
                  </Button>
                )}
              </>
            )}
          </div>
        </form>
      )}
      <div className="border-t border-line pt-4">
        <h3 id="payout-history" className="font-bold">
          {copy.history}
        </h3>
        {earnings.payoutRequests.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{copy.empty}</p>
        ) : (
          <ul
            aria-labelledby="payout-history"
            className="max-h-72 divide-y divide-line overflow-y-auto"
          >
            {earnings.payoutRequests.map((request) => (
              <li
                key={request.id}
                id={payoutAnchor(request.id)}
                tabIndex={-1}
                className="flex flex-wrap items-center justify-between gap-2 py-3 focus:bg-tint focus:outline-offset-[-2px] focus:outline-accent"
              >
                <PayoutSummary request={request} messages={messages} />
                <Badge
                  variant={request.status === 'REJECTED' ? 'default' : 'accent'}
                >
                  {copy.statuses[request.status]}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
