'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  issueRechargeCodeBatchSchema,
  parseEgpInputToPiasters,
  formatPiastersToEgpString,
  type RechargeCodeBatchSummary,
  type AdminApprovedTeacherSummary,
  type RechargeCodeBatch,
} from '@ma3afer/shared';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { fetchAdminApprovedTeachers } from '@/lib/api/admin-teaching-permissions';
import {
  fetchRechargeCodeBatches,
  fetchRechargeCodeBatch,
  revokeRechargeCodeBatch,
  issueRechargeCodeBatch,
  rechargeDownloadUrl,
} from '@/lib/api/admin-recharge-codes';

interface Props {
  messages: AppMessages;
  apiBaseUrl?: string;
}

export function AdminRechargeCodesWorkspace({ messages, apiBaseUrl }: Props) {
  const copy = messages.rechargeCodes;
  const [summaries, setSummaries] = useState<RechargeCodeBatchSummary[]>([]);
  const [revision, setRevision] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [teachers, setTeachers] = useState<
    AdminApprovedTeacherSummary[] | null
  >(null);
  const [teacherError, setTeacherError] = useState(false);
  const [invalidValue, setInvalidValue] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batch, setBatch] = useState<RechargeCodeBatch | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetchAdminApprovedTeachers({ baseUrl: apiBaseUrl }),
      fetchRechargeCodeBatches(apiBaseUrl),
    ]).then(([result, list]) => {
      if (!active) return;
      if (list.ok) setSummaries(list.data.batches);
      else setError(copy.error);
      setTeachers(result.ok ? result.data.teachers : []);
      setTeacherError(!result.ok);
    });
    return () => {
      active = false;
    };
  }, [apiBaseUrl, revision, copy.error]);

  function refresh() {
    setError(null);
    setTeachers(null);
    setBatch(null);
    setConfirming(false);
    setRevision((value) => value + 1);
  }

  function teacherName(id: string | null) {
    if (!id) return copy.untagged;
    const teacher = teachers?.find((t) => t.id === id);
    return teacher?.displayName || teacher?.email || id;
  }

  async function open(id: string) {
    setError(null);
    setConfirming(false);
    setBatch(null);
    if (!id) return;
    setPending(true);
    const result = await fetchRechargeCodeBatch(id, apiBaseUrl);
    setPending(false);
    if (result.ok) setBatch(result.data);
    else setError(copy.error);
  }

  async function revoke() {
    if (!batch || pending) return;
    setPending(true);
    setError(null);
    const result = await revokeRechargeCodeBatch(batch.id, apiBaseUrl);
    setPending(false);
    setConfirming(false);
    if (result.ok) setBatch(result.data);
    else setError(copy.error);
  }

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const price = parseEgpInputToPiasters(String(data.get('value')));
    setInvalidValue(!price.ok);
    setError(null);
    if (!price.ok) return;
    const input = issueRechargeCodeBatchSchema.safeParse({
      valuePiasters: price.piasters,
      quantity: Number(data.get('quantity')),
      expiresOn: data.get('expiresOn'),
      teacherId: data.get('teacherId') || undefined,
    });
    if (!input.success) return setError(copy.invalid);
    setPending(true);
    const result = await issueRechargeCodeBatch(input.data, apiBaseUrl);
    setPending(false);
    if (!result.ok)
      return setError(
        result.status === 400 ? result.message || copy.invalid : copy.error,
      );
    const { id, teacherId, valuePiasters, quantity, expiresOn, createdAt } =
      result.data;
    setSummaries((current) => [
      { id, teacherId, valuePiasters, quantity, expiresOn, createdAt },
      ...current,
    ]);
    setBatch(result.data);
    setConfirming(false);
    form.reset();
  }

  return (
    <div dir="rtl" className="space-y-5">
      <form
        onSubmit={issue}
        className="space-y-4 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
      >
        <h2 className="studio-title text-xl font-extrabold">{copy.newBatch}</h2>
        <p className="text-base text-muted">{copy.help}</p>
        <fieldset
          disabled={pending || !teachers}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-2">
            <label className="font-bold" htmlFor="recharge-value">
              {copy.value}
            </label>
            <input
              className="studio-field"
              name="value"
              id="recharge-value"
              dir="ltr"
              inputMode="decimal"
              required
              placeholder="100.00"
              aria-invalid={invalidValue}
              aria-describedby={invalidValue ? 'value-error' : undefined}
              onChange={() => setInvalidValue(false)}
            />
            {invalidValue && (
              <p id="value-error" role="alert" className="text-sm text-accent">
                {copy.invalidValue}
              </p>
            )}
          </div>
          <label className="space-y-2 font-bold">
            {copy.quantity}
            <input
              className="studio-field"
              name="quantity"
              dir="ltr"
              type="number"
              min={1}
              max={1000}
              required
            />
          </label>
          <label className="space-y-2 font-bold">
            {copy.expires}
            <input
              className="studio-field"
              name="expiresOn"
              min={new Date().toLocaleDateString('en-CA', {
                timeZone: 'Africa/Cairo',
              })}
              dir="ltr"
              type="date"
              required
            />
          </label>
          <label className="space-y-2 font-bold">
            {copy.teacher}
            <select className="studio-field" name="teacherId">
              <option value="">{copy.untagged}</option>
              {teachers?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.displayName || t.email || t.id}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        {teacherError && <p role="alert">{copy.teacherError}</p>}
        <Button type="submit" disabled={pending || !teachers}>
          {copy.issue}
        </Button>
      </form>
      {error && (
        <p role="alert" className="font-bold text-accent">
          {error}
        </p>
      )}
      <section className="space-y-4 rounded-2xl border border-line bg-canvas p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2
            className="studio-title text-xl font-extrabold"
            id="issued-batches"
          >
            {copy.batches}
          </h2>
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={pending || !teachers}
          >
            {copy.refresh}
          </Button>
        </div>
        {(!teachers || pending) && <p role="status">{copy.loading}</p>}
        {teachers && !summaries.length && !error && <p>{copy.empty}</p>}
        {summaries.length > 0 && (
          <select
            aria-labelledby="issued-batches"
            disabled={pending || !teachers}
            className="studio-field"
            value={batch?.id ?? ''}
            onChange={(e) => void open(e.target.value)}
          >
            <option value="">{copy.choose}</option>
            {summaries.map((row) => (
              <option key={row.id} value={row.id}>
                {formatLocalizedTimestamp(row.createdAt)} ·{' '}
                {teacherName(row.teacherId)} · {row.quantity} ×{' '}
                {formatPiastersToEgpString(row.valuePiasters)} {copy.currency} ·{' '}
                {row.id.slice(0, 8)}
              </option>
            ))}
          </select>
        )}
        {batch && (
          <>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-bold">
              <bdi>{teacherName(batch.teacherId)}</bdi>
              <span>
                {copy.count} {batch.quantity}
              </span>
              <span>
                <bdi dir="ltr">
                  {formatPiastersToEgpString(batch.valuePiasters)}
                </bdi>{' '}
                {copy.currency}
              </span>
              <span>
                {copy.expires} <bdi dir="ltr">{batch.expiresOn}</bdi>
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['csv', 'pdf'] as const).map((format) => (
                <a
                  key={format}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  href={rechargeDownloadUrl(batch.id, format, apiBaseUrl)}
                >
                  {copy[format]}
                </a>
              ))}
              {batch.codes.some((item) => item.status === 'ACTIVE') &&
                !confirming && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() => setConfirming(true)}
                  >
                    {copy.revoke}
                  </Button>
                )}
            </div>
            {confirming && (
              <div className="space-y-3 rounded-xl bg-tint p-4 text-accent">
                <p>{copy.warning}</p>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => void revoke()} disabled={pending}>
                    {copy.confirm}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setConfirming(false)}
                    disabled={pending}
                  >
                    {copy.cancel}
                  </Button>
                </div>
              </div>
            )}
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {batch.codes.map(({ code, status }) => (
                <li
                  key={code}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <code
                    dir="ltr"
                    className="break-all text-sm font-bold sm:text-base"
                  >
                    {code}
                  </code>
                  <Badge variant={status === 'ACTIVE' ? 'accent' : 'default'}>
                    {copy.statuses[status]}
                  </Badge>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
