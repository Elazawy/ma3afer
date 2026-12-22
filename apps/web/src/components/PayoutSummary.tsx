import { formatPiastersToEgpString, type PayoutRequest } from '@ma3afer/shared';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';

export function PayoutSummary({
  request,
  messages,
}: {
  request: PayoutRequest;
  messages: AppMessages;
}) {
  return (
    <div className="space-y-1">
      <p className="font-bold">
        <bdi className="tabular-nums">
          {formatPiastersToEgpString(request.amountPiasters)}{' '}
          {messages.rechargeCodes.currency}
        </bdi>
        {' · '}
        {messages.payouts.methods[request.method]}
      </p>
      <time className="text-sm text-muted" dateTime={request.submittedAt}>
        {formatLocalizedTimestamp(request.submittedAt)}
      </time>
    </div>
  );
}
