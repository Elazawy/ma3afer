import { useEffect, useState, type FormEvent } from 'react';
import {
  contentLimitsSchema,
  formatPiastersToEgpString,
  parseEgpInputToPiasters,
  parseNonNegativeIntegerInput,
  type ContentLimits,
} from '@ma3afer/shared';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
} from '@/lib/api/json-request';

const path = '/admin/content-limits';

export function AdminContentLimits({
  messages,
  apiBaseUrl,
}: {
  messages: AppMessages;
  apiBaseUrl?: string;
}) {
  const copy = messages.contentLimits;
  const [limits, setLimits] = useState<ContentLimits | null>();
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>(
    'idle',
  );
  const [errors, setErrors] = useState<
    Partial<Record<keyof ContentLimits, string>>
  >({});
  const saving = status === 'saving';

  const loading = limits === undefined;
  useEffect(() => {
    if (!loading) return;
    let active = true;
    void executeStructuredJsonRequest(
      () =>
        buildBrowserApiClient({ baseUrl: apiBaseUrl }).GET(
          path,
          buildJsonRequestInit(),
        ),
      contentLimitsSchema,
    ).then((result) => {
      if (active) setLimits(result.ok ? result.data : null);
    });
    return () => {
      active = false;
    };
  }, [apiBaseUrl, loading]);

  if (limits === undefined) return <p role="status">{copy.loading}</p>;
  if (limits === null)
    return (
      <div className="space-y-3">
        <p role="alert">{copy.loadFailed}</p>
        <Button variant="outline" onClick={() => setLimits(undefined)}>
          {messages.workspace.retryCta}
        </Button>
      </div>
    );

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const integer = (name: keyof ContentLimits) =>
      parseNonNegativeIntegerInput(String(form.get(name)));
    const price = parseEgpInputToPiasters(String(form.get('minPricePiasters')));
    const input = contentLimitsSchema.safeParse({
      minPricePiasters: price.ok ? price.piasters : null,
      maxEarlyExpiryDays: integer('maxEarlyExpiryDays'),
      maxLateExpiryDays: integer('maxLateExpiryDays'),
      minViewLimit: integer('minViewLimit'),
      maxViewLimit: integer('maxViewLimit'),
    });
    if (!input.success) {
      const next: typeof errors = {};
      for (const issue of input.error.issues) {
        const key = issue.path[0] as keyof ContentLimits | undefined;
        if (!key) next.maxViewLimit = copy.invalidRange;
        else if (key === 'minPricePiasters') next[key] = copy.invalidPrice;
        else if (key === 'minViewLimit' || key === 'maxViewLimit')
          next[key] = copy.invalidViews;
        else next[key] = copy.invalidDays;
      }
      setErrors(next);
      return;
    }
    setStatus('saving');
    const result = await executeStructuredJsonRequest(
      () =>
        buildBrowserApiClient({ baseUrl: apiBaseUrl }).PUT(path, {
          ...buildJsonRequestInit(),
          body: input.data,
        }),
      contentLimitsSchema,
    );
    setStatus(result.ok ? 'saved' : 'failed');
  }

  const field = (name: keyof ContentLimits) => {
    const price = name === 'minPricePiasters';
    const error = errors[name];
    return (
      <div>
        <label className="block text-sm font-bold">
          {copy[name]}
          <input
            className="studio-field mt-2 tabular-nums"
            dir="ltr"
            name={name}
            inputMode={price ? 'decimal' : 'numeric'}
            defaultValue={
              price
                ? formatPiastersToEgpString(limits.minPricePiasters)
                : limits[name]
            }
            aria-invalid={!!error}
            aria-describedby={error ? name + '-error' : undefined}
          />
        </label>
        {error && (
          <p
            role="alert"
            id={name + '-error'}
            className="mt-2 text-sm font-bold text-accent"
          >
            {error}
          </p>
        )}
      </div>
    );
  };

  return (
    <form
      dir="rtl"
      aria-labelledby="content-limits-heading"
      aria-busy={saving}
      className="space-y-6 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
      onSubmit={save}
      onChange={() => {
        setErrors({});
        setStatus('idle');
      }}
    >
      <div>
        <h2
          id="content-limits-heading"
          className="text-xl font-extrabold after:mt-3 after:block after:h-1 after:w-10 after:rounded-full after:bg-brand"
        >
          {copy.heading}
        </h2>
        <p className="mt-2 max-w-prose text-base leading-loose text-muted">
          {copy.hint}
        </p>
      </div>
      <fieldset disabled={saving} className="min-w-0 space-y-5">
        <div className="max-w-sm">{field('minPricePiasters')}</div>
        <div className="space-y-3 border-t border-line pt-5">
          <h3 className="text-lg font-extrabold">{copy.expiry}</h3>
          <p className="text-base leading-loose text-muted">
            {copy.expiryHint}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {field('maxEarlyExpiryDays')}
            {field('maxLateExpiryDays')}
          </div>
        </div>
        <div className="space-y-3 border-t border-line pt-5">
          <h3 className="text-lg font-extrabold">{copy.views}</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {field('minViewLimit')}
            {field('maxViewLimit')}
          </div>
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? copy.saving : copy.save}
        </Button>
        {status === 'saved' && (
          <p role="status" className="text-sm font-bold">
            {copy.saved}
          </p>
        )}
        {status === 'failed' && (
          <p role="alert" className="text-sm font-bold text-accent">
            {copy.failed}
          </p>
        )}
      </div>
    </form>
  );
}
