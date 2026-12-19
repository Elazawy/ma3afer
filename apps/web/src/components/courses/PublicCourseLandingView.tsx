import Link from 'next/link';
import {
  accessEndDate,
  type PublicCourseDetailResponse,
  type PublicCourseLectureItem,
} from '@ma3afer/shared';
import {
  ArrowLeft,
  BookOpen,
  ClipboardCheck,
  FileText,
  PlayCircle,
  User,
} from 'lucide-react';
import { ErrorPage } from '@/components/errors/ErrorPage';
import { PublicHeader } from '@/components/shell/PublicHeader';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { cn } from '@/lib/utils';
import { EgpPrice } from './course-display';
import { PurchasePanel } from './PurchasePanel';
import { FreePreviewPlayer } from './FreePreviewPlayer';

interface PublicCourseLandingViewProps {
  data: PublicCourseDetailResponse;
  messages: AppMessages;
}

function renderItemTypeIcon(type: PublicCourseLectureItem['type']) {
  switch (type) {
    case 'VIDEO':
      return (
        <PlayCircle
          className="h-4 w-4 shrink-0 text-accent"
          aria-hidden="true"
        />
      );
    case 'ATTACHMENT':
      return (
        <FileText className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
      );
    case 'QUIZ':
      return (
        <ClipboardCheck
          className="h-4 w-4 shrink-0 text-ink"
          aria-hidden="true"
        />
      );
  }
}

function renderItemMeta(
  item: PublicCourseLectureItem,
  copy: AppMessages['publicCourse'],
): React.JSX.Element | null {
  if (item.type === 'VIDEO' && item.video) {
    const minutes =
      item.video.durationSeconds !== null
        ? Math.max(1, Math.round(item.video.durationSeconds / 60))
        : null;
    const status = item.video.isReady
      ? copy.itemReadyLabel
      : copy.itemPreparingLabel;
    return (
      <>
        {minutes !== null ? (
          <>
            <bdi dir="ltr" className="tabular-nums">
              {minutes}
            </bdi>{' '}
            {copy.videoDurationMinutesUnit} ·{' '}
          </>
        ) : null}
        {status}
      </>
    );
  }

  if (item.type === 'ATTACHMENT' && item.attachment) {
    return (
      <>
        {item.attachment.isReady
          ? copy.itemReadyLabel
          : copy.itemPreparingLabel}
      </>
    );
  }

  if (item.type === 'QUIZ' && item.quiz) {
    return (
      <>
        <bdi dir="ltr" className="tabular-nums">
          {item.quiz.questionCount}
        </bdi>{' '}
        {copy.quizQuestionsUnit}
        {item.quiz.timeLimitMinutes !== null ? (
          <>
            {' · '}
            <bdi dir="ltr" className="tabular-nums">
              {item.quiz.timeLimitMinutes}
            </bdi>{' '}
            {copy.videoDurationMinutesUnit}
          </>
        ) : null}
      </>
    );
  }

  return null;
}

export function PublicCourseErrorView({
  messages,
}: {
  messages: AppMessages;
}): React.JSX.Element {
  const copy = messages.publicCourse;
  return (
    <ErrorPage
      code="503"
      badge={copy.errorBadge}
      title={copy.errorTitle}
      description={copy.errorDescription}
      actions={
        <Link
          href="/"
          className={cn(buttonVariants({ variant: 'default', size: 'lg' }))}
        >
          <span>{copy.backHomeCta}</span>
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
        </Link>
      }
    />
  );
}

export function PublicCourseLandingView({
  data,
  messages,
}: PublicCourseLandingViewProps): React.JSX.Element {
  const { course, sections, packages } = data;
  const members = new Map(
    sections.flatMap((section) =>
      section.lectures.map(
        ({ id, title, isFree }) => [id, { id, title, isFree }] as const,
      ),
    ),
  );
  const copy = messages.publicCourse;
  const offering = course.subjectOffering;
  const teacherName = (
    <bdi>{course.teacher.displayName ?? copy.unnamedTeacher}</bdi>
  );

  const totalLecturesCount = sections.reduce(
    (sum, section) => sum + section.lectures.length,
    0,
  );
  const freePreviewsCount = sections.reduce(
    (sum, section) =>
      sum + section.lectures.filter((lecture) => lecture.isFree).length,
    0,
  );

  return (
    <div className="min-h-dvh bg-subtle">
      <PublicHeader messages={messages} />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-7 lg:px-10 lg:py-12">
        <section
          aria-labelledby="public-course-title"
          className="rounded-2xl border border-line bg-canvas p-5 sm:p-8"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">{offering.subject.nameAr}</Badge>
            <Badge variant="ink">{offering.grade.nameAr}</Badge>
            <Badge variant="default">{offering.track.nameAr}</Badge>
            <Badge variant="default">
              {copy.systemLabels[offering.track.system]}
            </Badge>
            <Badge variant="default">
              {copy.academicYearLabel}:{' '}
              <bdi dir="ltr" className="tabular-nums">
                {course.academicYear}
              </bdi>
            </Badge>
          </div>

          <h1
            id="public-course-title"
            className="studio-title mt-5 text-2xl font-extrabold leading-snug sm:text-4xl"
          >
            {course.title}
          </h1>

          {course.description ? (
            <p className="mt-5 max-w-[68ch] text-base leading-loose text-muted">
              {course.description}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
            <div className="flex items-center gap-2.5 text-sm font-bold text-ink">
              <User
                className="h-4 w-4 shrink-0 text-accent"
                aria-hidden="true"
              />
              <span className="text-muted">{copy.teacherLabel}:</span>
              {course.teacher.hasPublicProfile ? (
                <Link
                  href={`/teachers/${course.teacher.id}`}
                  className="underline underline-offset-4 hover:text-accent"
                >
                  {teacherName}
                </Link>
              ) : (
                teacherName
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="ink">
                <bdi dir="ltr" className="tabular-nums">
                  {sections.length}
                </bdi>{' '}
                {copy.sectionsCountLabel}
              </Badge>
              <Badge variant="default">
                <bdi dir="ltr" className="tabular-nums">
                  {totalLecturesCount}
                </bdi>{' '}
                {copy.lecturesCountLabel}
              </Badge>
              {freePreviewsCount > 0 ? (
                <Badge variant="accent">
                  <bdi dir="ltr" className="tabular-nums">
                    {freePreviewsCount}
                  </bdi>{' '}
                  {copy.freePreviewsCountLabel}
                </Badge>
              ) : null}
            </div>
          </div>
        </section>

        {packages.length > 0 && (
          <section
            aria-labelledby="packages-heading"
            className="rounded-2xl border border-line bg-canvas p-5 sm:p-8"
          >
            <h2 id="packages-heading" className="text-xl font-extrabold">
              {copy.packagesHeading}
            </h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {packages.map((pkg) => (
                <article
                  key={pkg.id}
                  id={`package-${pkg.id}`}
                  className="min-w-0 rounded-xl bg-subtle p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-extrabold wrap-anywhere">{pkg.name}</h3>
                    <Badge variant="ink">
                      <EgpPrice
                        piasters={pkg.pricePiasters}
                        unit={copy.currencyUnit}
                      />
                    </Badge>
                  </div>
                  <PurchasePanel
                    id={pkg.id}
                    accessEndsOn={accessEndDate(
                      course.academicYear,
                      pkg.accessEndOffsetDays,
                    )}
                    pricePiasters={pkg.pricePiasters}
                    title={pkg.name}
                    lectures={pkg.lectureIds.map((id) => members.get(id)!)}
                    messages={messages}
                  />
                </article>
              ))}
            </div>
          </section>
        )}

        <section
          aria-labelledby="public-course-outline-heading"
          className="rounded-2xl border border-line bg-canvas p-5 sm:p-8"
        >
          <div className="border-b border-line pb-4">
            <h2
              id="public-course-outline-heading"
              className="flex items-center gap-2 text-xl font-extrabold"
            >
              <BookOpen
                className="h-5 w-5 shrink-0 text-brand"
                aria-hidden="true"
              />
              <span>{copy.outlineHeading}</span>
            </h2>
            <p className="mt-2 max-w-[65ch] text-sm font-medium leading-loose text-muted">
              {copy.outlineSubtitle}
            </p>
          </div>

          {sections.length === 0 ? (
            <p className="mt-5 rounded-xl bg-subtle p-4 text-sm font-bold text-muted">
              {copy.emptyOutline}
            </p>
          ) : (
            <ol
              aria-label={copy.outlineHeading}
              className="mt-6 divide-y divide-line"
            >
              {sections.map((section) => (
                <li
                  key={section.id}
                  data-section-id={section.id}
                  className="py-5 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Badge variant="ink">
                        {copy.sectionOrderLabel}{' '}
                        <bdi dir="ltr" className="tabular-nums">
                          {section.sortOrder}
                        </bdi>
                      </Badge>
                      <h3 className="text-base font-extrabold text-ink sm:text-lg">
                        {section.title}
                      </h3>
                    </div>
                    <span className="text-xs font-bold text-muted">
                      <bdi dir="ltr" className="tabular-nums">
                        {section.lectures.length}
                      </bdi>{' '}
                      {copy.lecturesCountLabel}
                    </span>
                  </div>

                  {section.lectures.length === 0 ? (
                    <p className="mt-2 text-sm font-semibold text-muted">
                      {copy.emptySectionLectures}
                    </p>
                  ) : (
                    <ol className="mt-3 divide-y divide-line rounded-xl bg-subtle">
                      {section.lectures.map((lecture) => (
                        <li
                          key={lecture.id}
                          id={`lecture-${lecture.id}`}
                          data-lecture-id={lecture.id}
                          className="p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                              <bdi
                                dir="ltr"
                                className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-canvas text-xs font-extrabold tabular-nums text-ink"
                              >
                                {lecture.sortOrder}
                              </bdi>
                              <h4 className="text-base font-extrabold text-ink">
                                {lecture.title}
                              </h4>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {!lecture.isFree && (
                                <Link
                                  href={`/student/courses/${course.id}/lectures/${lecture.id}`}
                                  prefetch={false}
                                  aria-label={
                                    messages.study.open + ' ' + lecture.title
                                  }
                                  className={buttonVariants({
                                    variant: 'outline',
                                    size: 'sm',
                                  })}
                                >
                                  <BookOpen className="size-4" aria-hidden />
                                  {messages.study.open}
                                </Link>
                              )}
                              {lecture.isFree ? (
                                <Badge variant="accent">
                                  {copy.freePreviewBadge}
                                </Badge>
                              ) : lecture.pricePiasters !== null ? (
                                <Badge variant="ink">
                                  <EgpPrice
                                    piasters={lecture.pricePiasters}
                                    unit={copy.currencyUnit}
                                  />
                                </Badge>
                              ) : null}
                            </div>
                          </div>

                          {!lecture.isFree &&
                            lecture.pricePiasters !== null && (
                              <PurchasePanel
                                key={lecture.pricePiasters}
                                id={lecture.id}
                                accessEndsOn={accessEndDate(
                                  course.academicYear,
                                  lecture.accessEndOffsetDays,
                                )}
                                title={lecture.title}
                                pricePiasters={lecture.pricePiasters}
                                messages={messages}
                              />
                            )}

                          {lecture.isFree && lecture.items.length > 0 ? (
                            <ol className="mt-3 space-y-2 border-t border-line pt-3">
                              {lecture.items.map((item) => {
                                const details = renderItemMeta(item, copy);
                                const meta = details && (
                                  <span className="text-xs font-semibold text-muted">
                                    {details}
                                  </span>
                                );
                                return (
                                  <li
                                    key={item.id}
                                    data-lecture-item-id={item.id}
                                    className="flex flex-wrap items-center justify-between gap-2 text-sm"
                                  >
                                    <div className="flex min-w-0 items-center gap-2">
                                      {renderItemTypeIcon(item.type)}
                                      <span className="font-bold text-ink">
                                        {item.title}
                                      </span>
                                      <span className="text-xs font-semibold text-muted">
                                        ({copy.itemTypes[item.type]})
                                      </span>
                                    </div>
                                    {item.type === 'VIDEO' &&
                                    item.video?.isReady ? (
                                      <FreePreviewPlayer
                                        path={{
                                          courseId: course.id,
                                          lectureId: lecture.id,
                                          itemId: item.id,
                                        }}
                                        title={item.title}
                                        copy={copy.preview}
                                      >
                                        {meta}
                                      </FreePreviewPlayer>
                                    ) : (
                                      meta
                                    )}
                                  </li>
                                );
                              })}
                            </ol>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      </main>
    </div>
  );
}
