'use client';

import { useState, type FormEvent } from 'react';
import { Tickets } from 'lucide-react';
import {
  batchCommissionPiasters,
  formatCommissionRateBps,
  formatPiastersToEgpString,
  issueContentCodeBatchSchema,
  MAX_CONTENT_CODES_PER_BATCH,
  rechargeDateInCairo,
  type ContentCodeBatch,
  type ContentCodeWorkspace,
  type IssueContentCodeBatch,
} from '@ma3afer/shared';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import {
  fetchContentCodes,
  issueContentCodes,
  fetchContentCodeBatch,
  revokeContentCode,
} from '@/lib/api/teacher-content-codes';

interface Props {
  messages: AppMessages;
  apiBaseUrl?: string;
}

export function TeacherContentCodes({
  messages,
  apiBaseUrl,
  spendablePiasters,
  onEarningsChanged,
}: Props & {
  spendablePiasters?: number | null;
  onEarningsChanged?: () => void;
}) {
  const copy = messages.contentCodes;
  const common = messages.rechargeCodes;
  const [expanded, setExpanded] = useState(false);
  const [loadedWorkspace, setLoadedWorkspace] =
    useState<ContentCodeWorkspace | null>(null);
  const [batch, setBatch] = useState<ContentCodeBatch | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Keep the form and any retry ID mounted across dashboard refreshes.
  const workspace =
    loadedWorkspace && typeof spendablePiasters === 'number'
      ? { ...loadedWorkspace, availablePiasters: spendablePiasters }
      : loadedWorkspace;
  function acceptWorkspace(data: ContentCodeWorkspace) {
    setLoadedWorkspace(data);
    if (
      typeof spendablePiasters === 'number' &&
      data.availablePiasters !== spendablePiasters
    )
      onEarningsChanged?.();
  }

  async function load() {
    setExpanded(true);
    setLoadedWorkspace(null);
    setBatch(null);
    setError('');
    setBusy(true);
    const result = await fetchContentCodes(apiBaseUrl);
    setBusy(false);
    if (result.ok) acceptWorkspace(result.data);
    else setError(common.error);
  }

  async function refreshInPlace(): Promise<boolean> {
    const result = await fetchContentCodes(apiBaseUrl);
    if (!result.ok) {
      setLoadedWorkspace(null);
      setBatch(null);
      setError(copy.changed);
      return false;
    }
    acceptWorkspace(result.data);
    if (!result.data.targets.length) {
      setError(copy.changed);
    }
    return true;
  }

  function issued(next: ContentCodeBatch) {
    if (!workspace) return;
    const { codes, ...receipt } = next;
    setBatch({ ...receipt, codes });
    setLoadedWorkspace({
      ...workspace,
      availablePiasters:
        spendablePiasters === undefined
          ? workspace.availablePiasters - next.commissionPiasters
          : workspace.availablePiasters,
      batches: [receipt, ...workspace.batches],
    });
    onEarningsChanged?.();
  }

  return (
    <section
      dir="rtl"
      aria-labelledby="content-codes-heading"
      className="min-w-0 space-y-4 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2
            id="content-codes-heading"
            className="flex items-center gap-2 text-xl font-extrabold"
          >
            <Tickets aria-hidden="true" className="size-5" />
            {copy.heading}
          </h2>
          <p className="text-sm font-medium text-muted">{copy.intro}</p>
        </div>
        <Button
          variant="outline"
          disabled={busy}
          aria-expanded={expanded}
          onClick={() => (expanded ? setExpanded(false) : void load())}
        >
          {expanded ? copy.close : copy.manage}
        </Button>
      </div>
      {expanded && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            {workspace && spendablePiasters !== null && (
              <p className="font-bold">
                {copy.available}{' '}
                <bdi className="text-accent">
                  {formatPiastersToEgpString(workspace.availablePiasters)}{' '}
                  {common.currency}
                </bdi>
              </p>
            )}
            <Button size="sm" variant="outline" disabled={busy} onClick={load}>
              {common.refresh}
            </Button>
          </div>
          {error && <p role="alert">{error}</p>}
          {busy && !workspace && <p role="status">{common.loading}</p>}
          {workspace && (
            <>
              {workspace.targets.length ? (
                <IssueForm
                  messages={messages}
                  apiBaseUrl={apiBaseUrl}
                  workspace={workspace}
                  busy={busy || spendablePiasters === null}
                  setBusy={setBusy}
                  onIssued={issued}
                  onOfferChanged={refreshInPlace}
                />
              ) : (
                <p>{copy.empty}</p>
              )}
              <BatchHistory
                messages={messages}
                apiBaseUrl={apiBaseUrl}
                key={batch?.id}
                summaries={workspace.batches}
                busy={busy}
                setBusy={setBusy}
                batch={batch}
                setBatch={setBatch}
              />
            </>
          )}
        </>
      )}
    </section>
  );
}

function IssueForm({
  messages,
  apiBaseUrl,
  workspace,
  busy,
  setBusy,
  onIssued,
  onOfferChanged,
}: Props & {
  workspace: ContentCodeWorkspace;
  busy: boolean;
  setBusy: (value: boolean) => void;
  onIssued: (batch: ContentCodeBatch) => void;
  onOfferChanged: () => Promise<boolean>;
}) {
  const copy = messages.contentCodes;
  const common = messages.rechargeCodes;
  const [offer, setOffer] = useState<{
    input: IssueContentCodeBatch;
    title: string;
    courseTitle: string;
  } | null>(null);
  const review = offer?.input;
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState<
    'retry' | 'invalid' | 'insufficient' | 'changed' | null
  >(null);
  const commission = review
    ? batchCommissionPiasters(
        review.pricePiasters,
        review.quantity,
        review.commissionRateBps,
      )
    : 0;
  // A lost response may already have debited the commission. Retry that
  // same request ID even when a fresh batch would now exceed the balance.
  const insufficient =
    error === 'insufficient' ||
    (error !== 'retry' && commission > workspace.availablePiasters);
  const oversized = commission > 2147483647;

  function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || review) return;
    const data = new FormData(event.currentTarget);
    const target = workspace.targets.find(
      (item) => item.targetType + item.targetId === data.get('target'),
    );
    const input = issueContentCodeBatchSchema.safeParse({
      targetType: target?.targetType,
      targetId: target?.targetId,
      pricePiasters: target?.pricePiasters,
      commissionRateBps: workspace.commissionRateBps,
      quantity: Number(data.get('quantity')),
      expiresOn: data.get('expiresOn'),
      requestId: crypto.randomUUID(),
    });
    if (!target || !input.success) return setError('invalid');
    setError(null);
    setExpired(false);
    setOffer({
      input: input.data,
      title: target.title,
      courseTitle: target.courseTitle,
    });
  }

  async function confirm(form: HTMLFormElement) {
    if (!review || busy || insufficient || oversized) return;
    setBusy(true);
    setError(null);
    const result = await issueContentCodes(review, apiBaseUrl);
    setBusy(false);
    if (!result.ok) {
      if (result.fieldErrors?.expiresOn) {
        setOffer(null);
        setExpired(true);
        return;
      }
      if (result.code === 'INSUFFICIENT_EARNINGS')
        return setError('insufficient');
      if (result.code === 'OFFER_CHANGED') {
        setOffer(null);
        setError('changed');
        setBusy(true);
        await onOfferChanged();
        setBusy(false);
        return;
      }
      return setError(result.status === 400 ? 'invalid' : 'retry');
    }
    setOffer(null);
    form.reset();
    onIssued(result.data);
  }

  return (
    <form onSubmit={preview} className="space-y-4">
      <fieldset
        disabled={busy || !!review}
        className={review ? 'hidden' : 'grid min-w-0 gap-3 sm:grid-cols-2'}
      >
        <label className="min-w-0 space-y-2 font-bold sm:col-span-2">
          {copy.target}
          <select
            name="target"
            className="studio-field"
            required
            defaultValue=""
          >
            <option value="">{copy.choose}</option>
            {workspace.targets.map((item) => (
              <option
                key={item.targetType + item.targetId}
                value={item.targetType + item.targetId}
              >
                {copy.targetLabels[item.targetType]} · {item.title} ·{' '}
                {item.courseTitle} ·{' '}
                {formatPiastersToEgpString(item.pricePiasters)}{' '}
                {common.currency}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0 space-y-2 font-bold">
          {common.quantity}
          <input
            name="quantity"
            className="studio-field"
            dir="ltr"
            type="number"
            required
            min={1}
            max={MAX_CONTENT_CODES_PER_BATCH}
          />
        </label>
        <div className="min-w-0 space-y-2 font-bold">
          <label htmlFor="content-expiry">
            {messages.accessExpiry.deadline}
          </label>
          <input
            name="expiresOn"
            id="content-expiry"
            aria-invalid={expired}
            aria-describedby={expired ? 'content-expiry-error' : undefined}
            onChange={() => setExpired(false)}
            className="studio-field"
            dir="ltr"
            type="date"
            min={rechargeDateInCairo(new Date())}
            required
          />
          {expired && (
            <p
              id="content-expiry-error"
              role="alert"
              className="text-sm text-accent"
            >
              {common.expiredDate}
            </p>
          )}
        </div>
      </fieldset>
      <p className="text-sm text-muted">{common.help}</p>
      {review ? (
        <div className="space-y-3 rounded-xl bg-subtle p-4">
          <div className="space-y-1 break-words border-b border-line pb-3">
            <p className="text-sm text-muted">
              {copy.targetLabels[review.targetType]} · {offer.courseTitle}
            </p>
            <strong>{offer.title}</strong>
            <p>
              {review.quantity} ×{' '}
              <bdi>
                {formatPiastersToEgpString(review.pricePiasters)}{' '}
                {common.currency}
              </bdi>
            </p>
            <p className="text-sm">
              {messages.accessExpiry.deadline}{' '}
              <bdi dir="ltr">{review.expiresOn}</bdi>
            </p>
          </div>
          <div
            className="flex flex-wrap justify-between gap-2 font-extrabold"
            role="status"
          >
            <span>
              {copy.total} (
              <bdi dir="ltr">
                {formatCommissionRateBps(review.commissionRateBps)}%
              </bdi>
              )
            </span>
            <bdi>
              {formatPiastersToEgpString(commission)} {common.currency}
            </bdi>
          </div>
          <p className="text-sm">{copy.charge}</p>
          {(insufficient || oversized) && (
            <p role="alert">{oversized ? copy.invalid : copy.insufficient}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy || insufficient || oversized}
              onClick={(event) => void confirm(event.currentTarget.form!)}
            >
              {copy.confirm}
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setOffer(null);
                setError(null);
              }}
            >
              {common.cancel}
            </Button>
          </div>
        </div>
      ) : (
        <Button type="submit" disabled={busy}>
          {copy.review}
        </Button>
      )}
      {error && error !== 'insufficient' && (
        <p role="alert" className="font-bold text-accent">
          {copy[error]}
        </p>
      )}
    </form>
  );
}

function BatchHistory({
  messages,
  apiBaseUrl,
  summaries,
  busy,
  setBusy,
  batch,
  setBatch,
}: Props & {
  summaries: ContentCodeWorkspace['batches'];
  busy: boolean;
  setBusy: (value: boolean) => void;
  batch: ContentCodeBatch | null;
  setBatch: (batch: ContentCodeBatch | null) => void;
}) {
  const copy = messages.contentCodes;
  const common = messages.rechargeCodes;
  const [confirming, setConfirming] = useState('');
  const [error, setError] = useState(false);
  const active =
    batch?.codes
      .filter((item) => item.status === 'ACTIVE')
      .map((item) => item.code) ?? [];

  async function open(id: string) {
    setConfirming('');
    setError(false);
    if (!id) return setBatch(null);
    setBusy(true);
    const result = await fetchContentCodeBatch(id, apiBaseUrl);
    setBusy(false);
    if (result.ok) setBatch(result.data);
    else setError(true);
  }

  async function revoke(id: string, code: string) {
    setError(false);
    setBusy(true);
    const result = await revokeContentCode(id, code, apiBaseUrl);
    setBusy(false);
    if (!result.ok) return setError(true);
    setConfirming('');
    setBatch(result.data);
  }

  if (!summaries.length)
    return <p className="text-sm text-muted">{common.empty}</p>;
  return (
    <div className="space-y-4 border-t border-line pt-4">
      <label className="block space-y-2 font-bold">
        {common.batches}
        <select
          className="studio-field"
          disabled={busy}
          value={batch?.id ?? ''}
          onChange={(event) => void open(event.target.value)}
        >
          <option value="">{common.choose}</option>
          {summaries.map((item) => (
            <option key={item.id} value={item.id}>
              {copy.targetLabels[item.targetType]} · {item.title} ·{' '}
              {item.quantity} · {formatLocalizedTimestamp(item.createdAt)}
            </option>
          ))}
        </select>
      </label>
      {error && !confirming && <p role="alert">{common.error}</p>}
      {batch && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 text-sm font-bold">
              <strong className="break-words">{batch.title}</strong>
              <p>
                {copy.total} (
                <bdi dir="ltr">
                  {formatCommissionRateBps(batch.commissionRateBps)}%
                </bdi>
                ) ·{' '}
                <bdi>
                  {formatPiastersToEgpString(batch.commissionPiasters)}{' '}
                  {common.currency}
                </bdi>
              </p>
              <p>
                {messages.accessExpiry.deadline}{' '}
                <bdi dir="ltr">{batch.expiresOn}</bdi>
              </p>
            </div>
            {!error && !busy && active.length > 0 && (
              <a
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
                download={'content-' + batch.id + '.txt'}
                href={
                  'data:text/plain;charset=utf-8,' +
                  encodeURIComponent(active.join('\n'))
                }
              >
                {copy.download}
              </a>
            )}
          </div>
          <ul className="max-h-96 divide-y divide-line overflow-y-auto">
            {batch.codes.map(({ code, status }) => (
              <li key={code} className="flex flex-wrap items-center gap-3 py-3">
                <bdi
                  dir="ltr"
                  className="me-auto break-all text-sm font-bold select-all"
                >
                  {code}
                </bdi>
                <Badge variant={status === 'ACTIVE' ? 'accent' : 'default'}>
                  {common.statuses[status]}
                </Badge>
                {status === 'ACTIVE' &&
                  (confirming === code ? (
                    <div className="flex w-full flex-wrap items-center gap-2">
                      {error && (
                        <p className="w-full text-sm text-accent" role="alert">
                          {common.error}
                        </p>
                      )}
                      <p className="me-auto text-sm">{copy.permanent}</p>
                      <Button
                        disabled={busy}
                        size="sm"
                        onClick={() => void revoke(batch.id, code)}
                      >
                        {common.confirm}
                      </Button>
                      <Button
                        disabled={busy}
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setError(false);
                          setConfirming('');
                        }}
                      >
                        {common.cancel}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      disabled={busy}
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setError(false);
                        setConfirming(code);
                      }}
                    >
                      {copy.revoke}
                    </Button>
                  ))}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
