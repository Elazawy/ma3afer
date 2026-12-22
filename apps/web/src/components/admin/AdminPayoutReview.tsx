import { useEffect, useState } from 'react';
import {
  PAYOUT_DECISIONS,
  type PayoutDecision,
  type PendingPayout,
} from '@ma3afer/shared';
import { Button } from '@/components/ui/button';
import { PayoutSummary } from '@/components/PayoutSummary';
import type { AppMessages } from '@/i18n';
import { decidePayout, fetchPendingPayouts } from '@/lib/api/payouts';

export function AdminPayoutReview({
  messages,
  apiBaseUrl,
}: {
  messages: AppMessages;
  apiBaseUrl?: string;
}) {
  const copy = messages.payouts;
  const [queue, setQueue] = useState<PendingPayout[] | 'loading' | 'error'>(
    'loading',
  );
  const [review, setReview] = useState<{
    id: string;
    decision: PayoutDecision;
    state: 'confirm' | 'saving' | 'uncertain';
  } | null>(null);
  const [notice, setNotice] = useState<string>();
  const saving = review?.state === 'saving';

  useEffect(() => {
    if (queue !== 'loading') return;
    let active = true;
    void fetchPendingPayouts(apiBaseUrl).then((result) => {
      if (active) setQueue(result.ok ? result.data : 'error');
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

  async function confirm() {
    if (!review || saving || !Array.isArray(queue)) return;
    const { id, decision } = review;
    setReview({ ...review, state: 'saving' });
    const result = await decidePayout(id, decision, apiBaseUrl);
    if (!result.ok && result.status !== 409 && result.status !== 404) {
      setReview({ ...review, state: 'uncertain' });
      return;
    }
    setQueue(queue.filter((request) => request.id !== id));
    setNotice(result.ok ? copy.decisions[decision].success : copy.conflict);
    setReview(null);
  }

  return (
    <section
      dir="rtl"
      aria-labelledby="payout-review"
      className="min-w-0 space-y-4 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="payout-review" className="text-xl font-extrabold">
          {copy.queue}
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
      {notice && (
        <p role="status" className="font-bold text-accent">
          {notice}
        </p>
      )}
      {queue === 'loading' ? (
        <p role="status">{copy.queueLoading}</p>
      ) : queue === 'error' ? (
        <p role="alert">{copy.queueError}</p>
      ) : queue.length === 0 ? (
        <p className="text-muted">{copy.queueEmpty}</p>
      ) : (
        <ul className="divide-y divide-line">
          {queue.map((request) => {
            const selected = review?.id === request.id ? review : null;
            return (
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
                {selected ? (
                  <div className="w-full space-y-3 rounded-xl bg-subtle p-3">
                    <p>{copy.decisions[selected.decision].consequence}</p>
                    {selected.state === 'uncertain' && (
                      <p role="alert">{copy.uncertain}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button disabled={saving} onClick={confirm}>
                        {copy.decisions[selected.decision].confirm}
                      </Button>
                      {selected.state === 'confirm' && (
                        <Button
                          variant="outline"
                          onClick={() => setReview(null)}
                        >
                          {copy.cancel}
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {PAYOUT_DECISIONS.map((decision) => (
                      <Button
                        key={decision}
                        variant={
                          decision === 'APPROVED' ? 'default' : 'outline'
                        }
                        disabled={!!review}
                        onClick={() => {
                          setNotice(undefined);
                          setReview({
                            id: request.id,
                            decision,
                            state: 'confirm',
                          });
                        }}
                      >
                        {copy.decisions[decision].action}
                      </Button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
