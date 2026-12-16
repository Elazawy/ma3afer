import Link from 'next/link';
import { ChevronLeft, UserRound, Search } from 'lucide-react';
import {
  MAX_COURSE_TITLE_LENGTH,
  publicCourseQuerySchema,
  type PublicCourseResults,
} from '@ma3afer/shared';
import { PublicHeader } from '@/components/shell/PublicHeader';
import { Button } from '@/components/ui/button';
import { getMessages } from '@/i18n';
import { getPublicCatalog } from '@/lib/api/public-catalog';

const messages = getMessages();
const copy = messages.publicCatalog;
export const metadata = { title: messages.nav.catalogLabel };

function TeacherLink({
  teacher,
}: {
  teacher: PublicCourseResults['teachers'][number];
}) {
  return (
    <Link
      className="inline-flex items-center gap-2 py-2 font-bold text-accent hover:underline"
      href={'/teachers/' + teacher.id}
    >
      <UserRound className="size-5 shrink-0" aria-hidden="true" />
      <bdi className="wrap-anywhere">
        {teacher.displayName ?? messages.publicCourse.unnamedTeacher}
      </bdi>
    </Link>
  );
}

function CourseResults({ courses, teachers }: PublicCourseResults) {
  const linkedTeachers = new Set(courses.map((course) => course.teacher.id));

  return (
    <ul className="divide-y divide-line">
      {teachers
        .filter((teacher) => !linkedTeachers.has(teacher.id))
        .map((teacher) => (
          <li key={teacher.id} className="py-3">
            <TeacherLink teacher={teacher} />
          </li>
        ))}
      {courses.map(
        ({ id, title, grade, track, subject, teacher, academicYear }) => (
          <li
            key={id}
            className="grid items-center gap-2 py-5 sm:grid-cols-[1fr_auto] sm:gap-x-6"
          >
            <p className="text-sm leading-loose text-muted sm:col-span-2">
              {grade} · {track} · {subject} · <bdi>{academicYear}</bdi>
            </p>
            <Link
              className="py-1 text-lg font-bold wrap-anywhere hover:text-accent"
              href={'/courses/' + id}
            >
              <bdi>{title}</bdi>
            </Link>
            <TeacherLink teacher={teacher} />
          </li>
        ),
      )}
    </ul>
  );
}

function Choices({
  items,
  base,
}: {
  items: { id: string; nameAr: string }[];
  base: string;
}) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            className="flex h-full items-center justify-between gap-3 rounded-xl border border-line bg-canvas p-5 font-bold hover:border-accent hover:text-accent"
            href={base + item.id}
          >
            {item.nameAr}
            <ChevronLeft
              className="size-5 shrink-0 text-accent"
              aria-hidden="true"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

type Params = Record<string, string | string[] | undefined>;
async function catalogContent(params: Params) {
  const parsed = publicCourseQuerySchema.safeParse(params);
  const empty = <p className="py-5 text-muted">{copy.empty}</p>;
  if (!parsed.success) return empty;
  const { gradeId, trackId } = parsed.data;
  const result = await getPublicCatalog(parsed.data).catch(() => undefined);
  if (result === undefined) {
    const query = new URLSearchParams(parsed.data).toString();
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3">
        <p>{copy.error}</p>
        <a
          className="font-bold text-accent underline"
          href={query ? '/catalog?' + query : '/catalog'}
        >
          {messages.workspace.retryCta}
        </a>
      </div>
    );
  }
  if (!result) return empty;
  if ('courses' in result)
    return (
      <>
        <h2 className="studio-title text-xl font-bold">{copy.results}</h2>
        {result.courses.length || result.teachers.length ? (
          <CourseResults {...result} />
        ) : (
          empty
        )}
      </>
    );
  const gradePath = '/catalog?gradeId=' + gradeId;
  if ('subjects' in result)
    return (
      <>
        <Link
          className="font-bold text-accent hover:underline"
          href={gradePath}
        >
          {result.grade.nameAr}
        </Link>{' '}
        · {result.track.nameAr}
        <h2 className="studio-title my-5 text-xl font-bold">{copy.subject}</h2>
        {result.subjects.length ? (
          <Choices
            items={result.subjects}
            base={gradePath + '&trackId=' + trackId + '&subjectId='}
          />
        ) : (
          empty
        )}
      </>
    );
  const grade = result.grades.find((item) => item.id === gradeId);
  if (gradeId && !grade) return empty;
  const items = grade ? grade.tracks : result.grades;
  return (
    <>
      {grade && <p className="text-muted">{grade.nameAr}</p>}
      <h2 className="studio-title my-5 text-xl font-bold">
        {grade ? copy.track : messages.hero.gradeLabel}
      </h2>
      {items.length ? (
        <Choices
          items={items}
          base={grade ? gradePath + '&trackId=' : '/catalog?gradeId='}
        />
      ) : (
        empty
      )}
    </>
  );
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  return (
    <div className="min-h-dvh bg-subtle">
      <PublicHeader messages={messages} />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-7 lg:py-12">
        <h1 className="studio-title text-3xl font-extrabold">
          {messages.nav.catalogLabel}
        </h1>
        <form
          role="search"
          method="get"
          action="/catalog"
          className="mt-6 grid grid-cols-[1fr_auto] gap-2"
        >
          <label
            htmlFor="catalog-search"
            className="col-span-2 text-sm font-semibold text-muted"
          >
            {copy.placeholder}
          </label>
          <input
            id="catalog-search"
            name="q"
            type="search"
            maxLength={MAX_COURSE_TITLE_LENGTH}
            defaultValue={typeof params.q === 'string' ? params.q : ''}
            className="studio-field min-w-0"
          />
          <Button type="submit" className="px-4 sm:px-6">
            <Search className="size-5" aria-hidden="true" />
            <span>{copy.search}</span>
          </Button>
        </form>
        <section className="mt-8 border-t border-line pt-6">
          {(params.gradeId || params.q) && (
            <Link
              className="mb-4 inline-block font-bold text-accent hover:underline"
              href="/catalog"
            >
              {messages.nav.tracksLabel}
            </Link>
          )}
          {await catalogContent(params)}
        </section>
      </main>
    </div>
  );
}
