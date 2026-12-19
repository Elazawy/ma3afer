import { LectureStudy } from '@/components/student/LectureStudy';
import { getMessages } from '@/i18n';

export default async function StudyPage({
  params,
}: {
  params: Promise<{ courseId: string; lectureId: string }>;
}) {
  const { courseId, lectureId } = await params;
  return (
    <LectureStudy
      key={courseId + lectureId}
      courseId={courseId}
      lectureId={lectureId}
      messages={getMessages()}
    />
  );
}
