import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';

export function AccessDeadline({
  expiresAt,
  messages,
}: {
  expiresAt?: string;
  messages: AppMessages;
}) {
  if (!expiresAt) return null;
  return (
    <p className="text-sm font-semibold leading-loose text-muted">
      {messages.study.ends}{' '}
      <time dateTime={expiresAt}>{formatLocalizedTimestamp(expiresAt)}</time>
    </p>
  );
}
