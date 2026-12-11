import { StudentHomeView } from '@/components/student/StudentHomeView';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getBrowserApiBaseUrl } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default function StudentPage(): React.JSX.Element {
  const messages = getMessages(DEFAULT_LOCALE);
  const apiBaseUrl = getBrowserApiBaseUrl();

  return <StudentHomeView messages={messages} apiBaseUrl={apiBaseUrl} />;
}
