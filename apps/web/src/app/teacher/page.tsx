import { TeacherDashboardView } from '@/components/teacher/TeacherDashboardView';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getBrowserApiBaseUrl } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default function TeacherDashboardPage(): React.JSX.Element {
  const messages = getMessages(DEFAULT_LOCALE);
  const apiBaseUrl = getBrowserApiBaseUrl();

  return <TeacherDashboardView messages={messages} apiBaseUrl={apiBaseUrl} />;
}
