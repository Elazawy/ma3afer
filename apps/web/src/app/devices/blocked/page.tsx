import { BlockedDevicesView } from '@/components/devices/BlockedDevicesView';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getBrowserApiBaseUrl } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default function BlockedDevicesPage(): React.JSX.Element {
  const messages = getMessages(DEFAULT_LOCALE);
  const apiBaseUrl = getBrowserApiBaseUrl();

  return <BlockedDevicesView messages={messages} apiBaseUrl={apiBaseUrl} />;
}
