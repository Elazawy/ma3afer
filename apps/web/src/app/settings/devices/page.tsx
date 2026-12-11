import { DevicesSettingsView } from '@/components/devices/DevicesSettingsView';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getBrowserApiBaseUrl } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default function DevicesSettingsPage(): React.JSX.Element {
  const messages = getMessages(DEFAULT_LOCALE);
  const apiBaseUrl = getBrowserApiBaseUrl();

  return <DevicesSettingsView messages={messages} apiBaseUrl={apiBaseUrl} />;
}
