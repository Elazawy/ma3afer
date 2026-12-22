import { BlockedDevicesView } from '@/components/devices/BlockedDevicesView';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getBrowserApiBaseUrl } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function BlockedDevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const { returnTo } = await searchParams;
  const messages = getMessages(DEFAULT_LOCALE);
  const apiBaseUrl = getBrowserApiBaseUrl();

  return (
    <BlockedDevicesView
      messages={messages}
      apiBaseUrl={apiBaseUrl}
      returnTo={typeof returnTo === 'string' ? returnTo : undefined}
    />
  );
}
