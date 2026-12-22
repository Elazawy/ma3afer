import { useEffect, useState, type FormEvent } from 'react';
import {
  formatPiastersToEgpString,
  parseNonNegativeIntegerInput,
  setPayoutMinimumSchema,
} from '@ma3afer/shared';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { fetchPayoutMinimum, savePayoutMinimum } from '@/lib/api/payouts';
import { AdminPayoutReview } from './AdminPayoutReview';

type Props = {
  messages: AppMessages;
  apiBaseUrl?: string;
};

export function AdminPayouts(props: Props) {
  return (
    <div className="space-y-5">
      <AdminPayoutReview {...props} />
      <PayoutMinimum {...props} />
    </div>
  );
}

function PayoutMinimum({ messages, apiBaseUrl }: Props) {
  const copy = messages.payouts;
  const [minimum, setMinimum] = useState<number | null>(null);
  const [status, setStatus] = useState<
    | 'loading'
    | 'loadFailed'
    | 'idle'
    | 'saving'
    | 'saved'
    | 'invalidMinimum'
    | 'failed'
  >('loading');
  const saving = status === 'saving';

  useEffect(() => {
    if (status !== 'loading') return;
    let active = true;
    void fetchPayoutMinimum(apiBaseUrl).then((result) => {
      if (!active) return;
      if (result.ok) setMinimum(result.data.minimumPayoutPiasters);
      setStatus(result.ok ? 'idle' : 'loadFailed');
    });
    return () => {
      active = false;
    };
  }, [apiBaseUrl, status]);

  if (status === 'loading') return <p role="status">{copy.loading}</p>;
  if (status === 'loadFailed')
    return (
      <div className="space-y-3">
        <p role="alert">{copy.loadFailed}</p>
        <Button onClick={() => setStatus('loading')}>
          {messages.workspace.retryCta}
        </Button>
      </div>
    );

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const raw = new FormData(event.currentTarget).get('minimum');
    const input = setPayoutMinimumSchema.safeParse({
      minimumPayoutPiasters: parseNonNegativeIntegerInput(String(raw)),
    });
    if (!input.success) return setStatus('invalidMinimum');
    setStatus('saving');
    const result = await savePayoutMinimum(
      input.data.minimumPayoutPiasters,
      apiBaseUrl,
    );
    if (result.ok) setMinimum(result.data.minimumPayoutPiasters);
    setStatus(result.ok ? 'saved' : 'failed');
  }

  return (
    <section
      dir="rtl"
      aria-labelledby="payout-settings"
      className="space-y-4 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
    >
      <h2 id="payout-settings" className="text-xl font-extrabold">
        {copy.heading}
      </h2>
      <p>
        {copy.minimum} ·{' '}
        <strong>
          {minimum === null ? (
            copy.unset
          ) : (
            <bdi>
              {formatPiastersToEgpString(minimum)}{' '}
              {messages.rechargeCodes.currency}
            </bdi>
          )}
        </strong>
      </p>
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 text-sm font-bold">
          {copy.minimumInput}
          <input
            className="studio-field mt-2"
            name="minimum"
            required
            dir="ltr"
            inputMode="numeric"
            disabled={saving}
            defaultValue={minimum ?? ''}
            onChange={() => setStatus('idle')}
          />
        </label>
        <Button type="submit" disabled={saving}>
          {copy.save}
        </Button>
      </form>
      {status === 'saved' && <p role="status">{copy.saved}</p>}
      {(status === 'failed' || status === 'invalidMinimum') && (
        <p role="alert">{copy[status]}</p>
      )}
    </section>
  );
}
