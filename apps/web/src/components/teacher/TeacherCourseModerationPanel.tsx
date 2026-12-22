'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD,
  COURSE_ERROR_CODES,
  type TeacherCourse,
} from '@ma3afer/shared';
import {
  ExternalLink,
  EyeOff,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import {
  republishTeacherCourse,
  returnTeacherCourseToDraft,
  submitTeacherCourse,
  unpublishTeacherCourse,
  type TeacherCourseMutationApiResult,
} from '@/lib/api/teacher-courses';
import { COURSE_STATUS_BADGE_VARIANT } from './course-form-helpers';

interface TeacherCourseModerationPanelProps {
  course: TeacherCourse;
  approvedCoursesCount: number;
  copy: AppMessages['teacherCourses'];
  apiBaseUrl?: string;
  onRefreshLimits: () => void;
  onCourseUpdated: (course: TeacherCourse) => void;
}

function mapModerationError(
  result: Extract<TeacherCourseMutationApiResult, { ok: false }>,
  errorsCopy: AppMessages['teacherCourses']['errors'],
): string {
  if (result.code === COURSE_ERROR_CODES.COURSE_REPUBLISH_FORBIDDEN) {
    return errorsCopy.republishForbidden;
  }
  if (result.code === COURSE_ERROR_CODES.COURSE_INVALID_STATUS_TRANSITION) {
    return errorsCopy.invalidTransition;
  }
  if (result.code === COURSE_ERROR_CODES.COURSE_NOT_FOUND) {
    return errorsCopy.notFound;
  }
  if (result.status === 0) {
    return errorsCopy.networkError;
  }
  return errorsCopy.moderationFailed;
}

export function TeacherCourseModerationPanel({
  course,
  approvedCoursesCount,
  copy,
  apiBaseUrl,
  onRefreshLimits,
  onCourseUpdated,
}: TeacherCourseModerationPanelProps): React.JSX.Element {
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const autoPublishReady =
    approvedCoursesCount >= COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD;
  const modCopy = copy.moderation;

  async function runAction(
    call: () => Promise<TeacherCourseMutationApiResult>,
    resolveSuccessNotice: (updated: TeacherCourse) => string,
  ): Promise<void> {
    if (submitting) {
      return;
    }
    setNotice(null);
    setError(null);
    setSubmitting(true);
    try {
      const result = await call();
      if (!result.ok) {
        if (result.code === COURSE_ERROR_CODES.COURSE_PRICE_BELOW_MINIMUM) {
          onRefreshLimits();
          setError(copy.errors.belowMinimum);
          return;
        }
        setError(mapModerationError(result, copy.errors));
        return;
      }
      onCourseUpdated(result.data.course);
      setNotice(resolveSuccessNotice(result.data.course));
    } finally {
      setSubmitting(false);
    }
  }

  const submittedAt = course.submittedAt
    ? formatLocalizedTimestamp(course.submittedAt)
    : null;
  const publishedAt = course.publishedAt
    ? formatLocalizedTimestamp(course.publishedAt)
    : null;
  const reviewedAt = course.reviewedAt
    ? formatLocalizedTimestamp(course.reviewedAt)
    : null;
  const unpublishedAt = course.unpublishedAt
    ? formatLocalizedTimestamp(course.unpublishedAt)
    : null;

  return (
    <section
      aria-labelledby="course-moderation-heading"
      className="space-y-4 rounded-2xl border border-line bg-canvas p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
        <h2
          id="course-moderation-heading"
          className="text-lg font-extrabold text-ink"
        >
          {modCopy.heading}
        </h2>
        <Badge variant={COURSE_STATUS_BADGE_VARIANT[course.status]}>
          {copy.statuses[course.status]}
        </Badge>
      </div>

      <div className="space-y-2 rounded-xl bg-subtle p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-muted">
            {modCopy.progressLabel}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={autoPublishReady ? 'accent' : 'ink'}>
              <bdi dir="ltr" className="tabular-nums">
                {approvedCoursesCount} {modCopy.progressDivider}{' '}
                {COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD}
              </bdi>
            </Badge>
            {autoPublishReady ? (
              <Badge variant="accent">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{modCopy.autoPublishUnlockedBadge}</span>
              </Badge>
            ) : null}
          </div>
        </div>
        <p className="text-xs font-medium leading-relaxed text-muted">
          {autoPublishReady
            ? modCopy.autoPublishHint
            : modCopy.reviewRequiredHint}
        </p>
      </div>

      {notice ? (
        <p
          role="status"
          className="rounded-xl bg-subtle px-4 py-3 text-sm font-extrabold text-ink"
        >
          {notice}
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-xl bg-tint px-4 py-3 text-sm font-bold text-accent"
        >
          {error}
        </p>
      ) : null}

      {course.status === 'DRAFT' ? (
        <div className="space-y-3">
          {course.rejectionReason ? (
            <div className="space-y-1.5 rounded-xl bg-tint p-3.5 text-accent">
              <p className="text-xs font-extrabold">
                {modCopy.previousRejectionHeading}
              </p>
              <p className="text-sm font-bold leading-relaxed">
                {course.rejectionReason}
              </p>
            </div>
          ) : null}

          <Button
            type="button"
            disabled={submitting}
            onClick={() =>
              void runAction(
                () => submitTeacherCourse(course.id, { baseUrl: apiBaseUrl }),
                (updated) =>
                  updated.status === 'PUBLISHED'
                    ? copy.notices.autoPublishedSuccess
                    : copy.notices.submittedForReviewSuccess,
              )
            }
          >
            <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {autoPublishReady
                ? submitting
                  ? modCopy.publishingNowLabel
                  : modCopy.publishNowCta
                : submitting
                  ? modCopy.submittingForReviewLabel
                  : modCopy.submitForReviewCta}
            </span>
          </Button>
        </div>
      ) : null}

      {course.status === 'IN_REVIEW' ? (
        <div className="space-y-2 text-sm">
          <p className="font-semibold leading-relaxed text-muted">
            {modCopy.inReviewNotice}
          </p>
          {submittedAt ? (
            <p className="text-xs font-semibold text-muted">
              {modCopy.submittedAtLabel}:{' '}
              <bdi dir="ltr" className="tabular-nums text-ink">
                {submittedAt}
              </bdi>
            </p>
          ) : null}
        </div>
      ) : null}

      {course.status === 'REJECTED' ? (
        <div className="space-y-3">
          <p className="text-sm font-semibold leading-relaxed text-muted">
            {modCopy.rejectedNotice}
          </p>
          {course.rejectionReason ? (
            <div className="space-y-1.5 rounded-xl bg-tint p-3.5 text-accent">
              <p className="text-xs font-extrabold">
                {modCopy.rejectionReasonLabel}
              </p>
              <p className="text-sm font-bold leading-relaxed">
                {course.rejectionReason}
              </p>
            </div>
          ) : null}
          {reviewedAt ? (
            <p className="text-xs font-semibold text-muted">
              {modCopy.reviewedAtLabel}:{' '}
              <bdi dir="ltr" className="tabular-nums text-ink">
                {reviewedAt}
              </bdi>
            </p>
          ) : null}
          <Button
            type="button"
            disabled={submitting}
            onClick={() =>
              void runAction(
                () =>
                  returnTeacherCourseToDraft(course.id, {
                    baseUrl: apiBaseUrl,
                  }),
                () => copy.notices.returnedToDraftSuccess,
              )
            }
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {submitting
                ? modCopy.returningToDraftLabel
                : modCopy.returnToDraftCta}
            </span>
          </Button>
        </div>
      ) : null}

      {course.status === 'PUBLISHED' ? (
        <div className="space-y-3">
          <p className="text-sm font-semibold leading-relaxed text-muted">
            {modCopy.publishedNotice}
          </p>
          {publishedAt ? (
            <p className="text-xs font-semibold text-muted">
              {modCopy.publishedAtLabel}:{' '}
              <bdi dir="ltr" className="tabular-nums text-ink">
                {publishedAt}
              </bdi>
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/courses/${course.id}`}
              className={buttonVariants({ variant: 'default', size: 'sm' })}
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{modCopy.viewPublicPageCta}</span>
            </Link>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={submitting}
              onClick={() =>
                void runAction(
                  () =>
                    unpublishTeacherCourse(course.id, { baseUrl: apiBaseUrl }),
                  () => copy.notices.unpublishedSuccess,
                )
              }
            >
              <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {submitting ? modCopy.unpublishingLabel : modCopy.unpublishCta}
              </span>
            </Button>
          </div>
        </div>
      ) : null}

      {course.status === 'UNPUBLISHED' ? (
        <div className="space-y-3">
          {course.unpublishedByRole === 'ADMIN' ? (
            <div className="space-y-2 rounded-xl bg-tint p-3.5 text-accent">
              <p className="flex items-center gap-2 text-sm font-extrabold">
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{modCopy.adminUnpublishedNotice}</span>
              </p>
              {course.unpublishReason ? (
                <p className="text-sm font-bold leading-relaxed">
                  {modCopy.unpublishReasonLabel}: {course.unpublishReason}
                </p>
              ) : null}
            </div>
          ) : (
            <>
              <p className="text-sm font-semibold leading-relaxed text-muted">
                {modCopy.teacherUnpublishedNotice}
              </p>
              <Button
                type="button"
                disabled={submitting}
                onClick={() =>
                  void runAction(
                    () =>
                      republishTeacherCourse(course.id, {
                        baseUrl: apiBaseUrl,
                      }),
                    () => copy.notices.republishedSuccess,
                  )
                }
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {submitting
                    ? modCopy.republishingLabel
                    : modCopy.republishCta}
                </span>
              </Button>
            </>
          )}
          {unpublishedAt ? (
            <p className="text-xs font-semibold text-muted">
              {modCopy.unpublishedAtLabel}:{' '}
              <bdi dir="ltr" className="tabular-nums text-ink">
                {unpublishedAt}
              </bdi>
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
