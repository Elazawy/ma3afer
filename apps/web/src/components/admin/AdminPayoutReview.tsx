import { useEffect, useState, type FormEvent } from 'react';
import {
  PAYOUT_DECISIONS,
  PAYOUT_REFERENCE_MAX_LENGTH,
  recordPayoutSchema,
  type ApprovedPayout,
  type PayoutDecision,
  type PendingPayout,
} from '@ma3afer/shared';
import { Button } from '@/components/ui/button';
import { PayoutSummary } from '@/components/PayoutSummary';
import type { AppMessages } from '@/i18n';
import {
  decidePayout,
  fetchApprovedPayouts,
  fetchPendingPayouts,
  recordPayout,
} from '@/lib/api/payouts';

type QueuedPayout = PendingPayout | ApprovedPayout;
type Action = PayoutDecision | 'PAID';
type Review = {
  id: string;
  action: Action;
  state: 'confirm' | 'saving' | 'uncertain' | 'conflict';
  reference: string;
};

function actionLabels(copy: AppMessages['payouts'], action: Action) {
  return action === 'PAID' ? copy.transfer : copy.decisions[action];
}

export function AdminPayoutReview({
  messages,
  apiBaseUrl,
}: {
  messages: AppMessages;
  apiBaseUrl?: string;
}) {
  const copy = messages.payouts;
  const [queue, setQueue] = useState<QueuedPayout[] | 'loading' | 'error'>(
    'loading',
  );
  const [review, setReview] = useState<Review | null>(null);
  const [notice, setNotice] = useState<{
    status: QueuedPayout['status'];
    text: string;
  }>();
  const saving = review?.state === 'saving';

  useEffect(() => {
    if (queue !== 'loading') return;
    let active = true;
    void Promise.all([
      fetchPendingPayouts(apiBaseUrl),
      fetchApprovedPayouts(apiBaseUrl),
    ]).then(([pending, approved]) => {
      if (!active) return;
      if (!pending.ok || !approved.ok) return setQueue('error');
      // A review can commit between the two reads. Prefer the approved version.
      const rows = new Map<string, QueuedPayout>();
      for (const row of [...pending.data, ...approved.data])
        rows.set(row.id, row);
      setQueue([...rows.values()]);
    });
    return () => {
      active = false;
    };
  }, [apiBaseUrl, queue]);

  function refresh() {
    setReview(null);
    setNotice(undefined);
    setQueue('loading');
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!review || saving || !Array.isArray(queue)) return;
    const { id, action, reference } = review;
    setReview({ ...review, state: 'saving' });
    const result =
      action === 'PAID'
        ? await recordPayout(id, reference, apiBaseUrl)
        : await decidePayout(id, action, apiBaseUrl);
    if (!result.ok) {
      const conflict = result.status === 409 || result.status === 404;
      setReview({ ...review, state: conflict ? 'conflict' : 'uncertain' });
      return;
    }
    // An approval receipt can be replayed after another Admin recorded payment.
    setQueue(
      action === 'APPROVED' ? 'loading' : queue.filter((row) => row.id !== id),
    );
    setNotice({
      status: action === 'PAID' ? 'APPROVED' : 'REQUESTED',
      text: actionLabels(copy, action).success,
    });
    setReview(null);
  }

  return (
    <>
      {(['REQUESTED', 'APPROVED'] as const).map((status) => {
        const approved = status === 'APPROVED';
        const actions: readonly Action[] = approved
          ? ['PAID']
          : PAYOUT_DECISIONS;
        const heading = approved ? 'payout-transfers' : 'payout-review';
        const requests = Array.isArray(queue)
          ? queue.filter((row) => row.status === status)
          : [];
        return (
          <section
            key={status}
            dir="rtl"
            aria-labelledby={heading}
            className="min-w-0 space-y-4 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id={heading} className="text-xl font-extrabold">
                {approved ? copy.transfer.queue : copy.queue}
              </h2>
              <Button
                size="sm"
                variant="outline"
                disabled={saving || queue === 'loading'}
                onClick={refresh}
              >
                {copy.refreshQueue}
              </Button>
            </div>
            {notice?.status === status && (
              <p role="status" className="font-bold text-accent">
                {notice.text}
              </p>
            )}
            {queue === 'loading' ? (
              <p role="status">{copy.queueLoading}</p>
            ) : queue === 'error' ? (
              <p role="alert">{copy.queueError}</p>
            ) : requests.length === 0 ? (
              <p className="text-muted">
                {approved ? copy.transfer.empty : copy.queueEmpty}
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {requests.map((request) => (
                  <li
                    key={request.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="font-extrabold wrap-anywhere">
                        <bdi>{request.teacherName}</bdi>
                      </p>
                      <bdi
                        dir="ltr"
                        className="block text-xs text-muted wrap-anywhere"
                      >
                        {request.teacherId}
                      </bdi>
                    </div>
                    <PayoutSummary request={request} messages={messages} />
                    {review?.id === request.id ? (
                      <ConfirmPayout
                        copy={copy}
                        review={review}
                        onChange={setReview}
                        onSubmit={confirm}
                        onRefresh={refresh}
                      />
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {actions.map((action) => (
                          <Button
                            key={action}
                            variant={
                              action === 'REJECTED' ? 'outline' : 'default'
                            }
                            disabled={!!review}
                            onClick={() => {
                              setNotice(undefined);
                              setReview({
                                id: request.id,
                                action,
                                state: 'confirm',
                                reference: '',
                              });
                            }}
                          >
                            {actionLabels(copy, action).action}
                          </Button>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}

function ConfirmPayout({
  copy,
  review,
  onChange,
  onSubmit,
  onRefresh,
}: {
  copy: AppMessages['payouts'];
  review: Review;
  onChange: (review: Review | null) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onRefresh: () => void;
}) {
  const { action, state, reference } = review;
  const payment = action === 'PAID';
  const labels = actionLabels(copy, action);
  const feedback = payment ? copy.transfer : copy;
  if (state === 'conflict') {
    return (
      <div className="w-full space-y-2">
        <p role="alert">{feedback.conflict}</p>
        <Button variant="outline" onClick={onRefresh}>
          {copy.refreshQueue}
        </Button>
      </div>
    );
  }
  const invalid =
    payment && !recordPayoutSchema.safeParse({ reference }).success;
  const showError = invalid && reference.length > 0;
  return (
    <form
      onSubmit={onSubmit}
      className="w-full min-w-0 space-y-3 rounded-xl bg-subtle p-3"
    >
      <p>{labels.consequence}</p>
      {payment && (
        <label className="block text-sm font-bold">
          {copy.transfer.reference}
          <input
            className="studio-field mt-2"
            required
            dir="ltr"
            autoComplete="off"
            maxLength={PAYOUT_REFERENCE_MAX_LENGTH}
            aria-invalid={showError}
            aria-describedby={showError ? 'reference-error' : undefined}
            readOnly={state !== 'confirm'}
            value={reference}
            onChange={(event) =>
              onChange({ ...review, reference: event.target.value })
            }
          />
        </label>
      )}
      {showError && (
        <p id="reference-error" role="alert">
          {copy.transfer.invalid}
        </p>
      )}
      {state === 'uncertain' && <p role="alert">{feedback.uncertain}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={state === 'saving' || invalid}>
          {labels.confirm}
        </Button>
        {state === 'confirm' && (
          <Button variant="outline" onClick={() => onChange(null)}>
            {copy.cancel}
          </Button>
        )}
      </div>
    </form>
  );
}
