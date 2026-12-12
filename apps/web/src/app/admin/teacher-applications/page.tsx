import { AdminShellView } from '@/components/admin/AdminShellView';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getBrowserApiBaseUrl } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default function AdminTeacherApplicationsPage(): React.JSX.Element {
  const messages = getMessages(DEFAULT_LOCALE);
  const apiBaseUrl = getBrowserApiBaseUrl();

  return (
    <AdminShellView
      messages={messages}
      apiBaseUrl={apiBaseUrl}
      initialSection="teacherApplications"
    />
  );
}
