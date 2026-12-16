import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpLeft, ChevronLeft, PlayCircle } from 'lucide-react';
import { ErrorPage } from '@/components/errors/ErrorPage';
import { PublicHeader } from '@/components/shell/PublicHeader';
import { buttonVariants } from '@/components/ui/button';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getPublicTeacher } from '@/lib/api/public-teachers';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ teacherId: string }>;
}

const messages = getMessages(DEFAULT_LOCALE);
const copy = messages.teacherProfile;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await getPublicTeacher((await params).teacherId);
  if (result.state !== 'ok') return {};
  return {
    title: `${result.data.displayName ?? messages.publicCourse.unnamedTeacher} — ${messages.brand.name}`,
    description: result.data.bio,
  };
}

export default async function PublicTeacherPage({ params }: Props) {
  const { teacherId } = await params;
  const result = await getPublicTeacher(teacherId);
  if (result.state === 'not_found') notFound();
  if (result.state === 'error') {
    return (
      <ErrorPage
        code="503"
        badge={messages.publicCourse.errorBadge}
        title={copy.error}
        description={copy.retry}
        actions={
          <a className={buttonVariants()} href={`/teachers/${teacherId}`}>
            {messages.workspace.retryCta}
          </a>
        }
      />
    );
  }
  const { displayName, bio, introVideoUrl, courses } = result.data;
  return (
    <div className="min-h-dvh bg-subtle">
      <PublicHeader messages={messages} />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-7 lg:py-12">
        <header className="space-y-5 rounded-2xl border border-line bg-canvas p-4 sm:p-6">
          <h1 className="studio-title text-2xl leading-snug font-extrabold wrap-anywhere sm:text-4xl">
            <bdi>{displayName ?? messages.publicCourse.unnamedTeacher}</bdi>
          </h1>
          {bio && (
            <p className="max-w-[68ch] leading-loose whitespace-pre-line wrap-anywhere">
              <bdi>{bio}</bdi>
            </p>
          )}
          {introVideoUrl && (
            <a
              className={buttonVariants()}
              href={introVideoUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {copy.watch}
              <ArrowUpLeft className="size-5" aria-hidden="true" />
            </a>
          )}
        </header>
        <h2 className="studio-title mt-10 mb-5 text-xl font-extrabold">
          {copy.courses}
        </h2>
        {courses.length === 0 && <p className="text-muted">{copy.empty}</p>}
        <ul className="grid items-start gap-5 md:grid-cols-2">
          {courses.map((course) => (
            <li
              key={course.id}
              className="rounded-2xl border border-line bg-canvas px-4 sm:px-6"
            >
              <h3>
                <Link
                  className="flex items-center justify-between gap-3 py-4 sm:py-6 text-lg font-extrabold wrap-anywhere hover:text-accent"
                  href={`/courses/${course.id}`}
                >
                  <bdi>{course.title}</bdi>
                  <ChevronLeft className="size-5 shrink-0" aria-hidden="true" />
                </Link>
              </h3>
              {course.freePreviews.length > 0 && (
                <ul className="divide-y divide-line border-t border-line">
                  {course.freePreviews.map((lecture) => (
                    <li key={lecture.id}>
                      <Link
                        className="flex items-center gap-3 py-4 text-sm font-bold hover:text-accent"
                        href={`/courses/${course.id}#lecture-${lecture.id}`}
                      >
                        <PlayCircle
                          className="size-5 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                        <bdi className="grow wrap-anywhere">
                          {lecture.title}
                        </bdi>
                        <span className="shrink-0 text-xs text-muted">
                          {messages.publicCourse.freePreviewBadge}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
