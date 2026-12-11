import { TeacherApplyView } from '@/components/teacher/TeacherApplyView';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getBrowserApiBaseUrl } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default function TeacherApplyPage(): React.JSX.Element {
  const messages = getMessages(DEFAULT_LOCALE);
  const apiBaseUrl = getBrowserApiBaseUrl();

  return <TeacherApplyView messages={messages} apiBaseUrl={apiBaseUrl} />;
}
