import {
  formatCommissionRateBps,
  formatPiastersToEgpString,
  type TeacherEarnings,
} from '@ma3afer/shared';
import { Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';

export function TeacherEarningsPanel({
  earnings,
  messages,
  refresh,
  onRetry,
}: {
  refresh?: 'loading' | 'error';
  onRetry: () => void;
  earnings: TeacherEarnings;
  messages: AppMessages;
}) {
  const copy = messages.teacherEarnings;
  const balances = [
    [copy.available, earnings.availablePiasters],
    [copy.pending, earnings.pendingPiasters],
    [copy.withdrawn, earnings.withdrawnPiasters],
    [copy.deductions, earnings.batchDeductionsPiasters],
  ] as const;

  function amount(piasters: number) {
    return (
      <bdi dir="auto" className="tabular-nums [overflow-wrap:anywhere]">
        {piasters < 0 ? '-' : ''}
        {formatPiastersToEgpString(Math.abs(piasters))}{' '}
        {messages.rechargeCodes.currency}
      </bdi>
    );
  }

  return (
    <section
      dir="rtl"
      aria-labelledby="teacher-earnings-heading"
      className="rounded-2xl border border-line bg-canvas p-4 sm:p-6"
    >
      <h2
        id="teacher-earnings-heading"
        className="studio-title text-xl font-extrabold"
      >
        <Wallet className="me-2 inline size-5" aria-hidden="true" />
        {copy.heading}
      </h2>
      {refresh === 'loading' ? (
        <p role="status" className="mt-4">
          {copy.refreshing}
        </p>
      ) : refresh === 'error' ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p role="alert">{copy.refreshError}</p>
          <Button variant="outline" onClick={onRetry}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : (
        <dl className="grid grid-cols-2 gap-4 py-5">
          {balances.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm font-semibold text-muted">{label}</dt>
              <dd className="mt-1 text-lg font-extrabold">{amount(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {earnings.sales.length === 0 ? (
        <p className="border-t border-line pt-4 text-muted">{copy.empty}</p>
      ) : (
        <details open className="border-t border-line">
          <summary className="cursor-pointer pt-4 font-bold">
            {copy.history} ({earnings.sales.length})
          </summary>
          <ul className="mt-3 max-h-96 divide-y divide-line overflow-y-auto">
            {earnings.sales.map((sale) => (
              <li key={sale.id} className="space-y-3 py-4 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="accent">
                    {messages.contentCodes.targetLabels[sale.targetType]}
                  </Badge>
                  {sale.status === 'REFUNDED' && (
                    <Badge>{messages.refunds.refunded}</Badge>
                  )}
                  <strong className="[overflow-wrap:anywhere]">
                    {sale.title}
                  </strong>
                  <span className="text-sm text-muted [overflow-wrap:anywhere]">
                    {sale.courseTitle}
                  </span>
                  <time
                    dateTime={sale.postedAt}
                    className="ms-auto text-xs text-muted"
                  >
                    {formatLocalizedTimestamp(sale.postedAt)}
                  </time>
                </div>
                <dl className="grid grid-cols-3 gap-x-2 gap-y-1 text-sm font-bold">
                  <div className="row-span-2 grid grid-rows-subgrid">
                    <dt className="text-xs text-muted">{copy.paid}</dt>
                    <dd>{amount(sale.pricePiasters)}</dd>
                  </div>
                  <div className="row-span-2 grid grid-rows-subgrid">
                    <dt className="text-xs text-muted">
                      {copy.commission}{' '}
                      <bdi dir="ltr">
                        ({formatCommissionRateBps(sale.commissionRateBps)}%)
                      </bdi>
                    </dt>
                    <dd>{amount(sale.commissionPiasters)}</dd>
                  </div>
                  <div className="row-span-2 grid grid-rows-subgrid">
                    <dt className="text-xs text-muted">{copy.net}</dt>
                    <dd>{amount(sale.earningPiasters)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
