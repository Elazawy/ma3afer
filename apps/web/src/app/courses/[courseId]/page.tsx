import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CoursePurchases } from '@/components/courses/LecturePurchasePanel';
import {
  PublicCourseErrorView,
  PublicCourseLandingView,
} from '@/components/courses/PublicCourseLandingView';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getCachedPublicCourse } from '@/lib/api/public-courses';

export const dynamic = 'force-dynamic';

interface PublicCoursePageProps {
  params: Promise<{ courseId: string }>;
}

export async function generateMetadata({
  params,
}: PublicCoursePageProps): Promise<Metadata> {
  const { courseId } = await params;
  const messages = getMessages(DEFAULT_LOCALE);
  const result = await getCachedPublicCourse(courseId);

  if (result.state !== 'ok') {
    return {
      title: messages.publicCourse.metadataFallbackTitle,
      description: messages.publicCourse.metadataFallbackDescription,
    };
  }

  const { course } = result.data;
  const summary = `${course.subjectOffering.subject.nameAr} · ${course.subjectOffering.grade.nameAr} · ${course.subjectOffering.track.nameAr}`;

  return {
    title: `${course.title} — ${messages.brand.name}`,
    description: course.description ?? summary,
  };
}

export default async function PublicCoursePage({
  params,
}: PublicCoursePageProps): Promise<React.JSX.Element> {
  const { courseId } = await params;
  const messages = getMessages(DEFAULT_LOCALE);
  const result = await getCachedPublicCourse(courseId);

  if (result.state === 'not_found') {
    notFound();
  }

  if (result.state === 'error') {
    return <PublicCourseErrorView messages={messages} />;
  }

  return (
    <CoursePurchases key={courseId}>
      <PublicCourseLandingView data={result.data} messages={messages} />
    </CoursePurchases>
  );
}
