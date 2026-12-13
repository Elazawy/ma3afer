import { TeacherCourseEditorView } from '@/components/teacher/TeacherCourseEditorView';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getBrowserApiBaseUrl } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

interface TeacherCourseEditorPageProps {
  params: Promise<{ courseId: string }>;
}

export default async function TeacherCourseEditorPage({
  params,
}: TeacherCourseEditorPageProps): Promise<React.JSX.Element> {
  const { courseId } = await params;
  const messages = getMessages(DEFAULT_LOCALE);
  const apiBaseUrl = getBrowserApiBaseUrl();

  return (
    <TeacherCourseEditorView
      courseId={courseId}
      messages={messages}
      apiBaseUrl={apiBaseUrl}
    />
  );
}
