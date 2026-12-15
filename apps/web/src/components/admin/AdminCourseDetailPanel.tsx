'use client';

import { useState } from 'react';
import Link from 'next/link';
import type {
  AdminCourseActor,
  AdminCourseDetail,
  AdminCourseFilterStatus,
} from '@ma3afer/shared';
import {
  COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD,
  formatPiastersToEgpString,
  MAX_COURSE_MODERATION_REASON_LENGTH,
  adminUnpublishReasonInputSchema,
  rejectCourseInputSchema,
} from '@ma3afer/shared';
import {
  Ban,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  ShieldX,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { cn } from '@/lib/utils';
import { adminFieldClassName } from './catalog-form-helpers';

export type AdminCourseSubmittingAction =
  | 'approve'
  | 'reject'
  | 'unpublishCourse'
  | 'republishCourse'
  | 'unpublishLecture'
  | 'republishLecture'
  | null;

export const ADMIN_COURSE_STATUS_BADGE_VARIANT: Record<
  AdminCourseFilterStatus,
  'default' | 'accent' | 'ink' | 'alert'
> = {
  IN_REVIEW: 'ink',
  PUBLISHED: 'accent',
  REJECTED: 'alert',
  UNPUBLISHED: 'default',
};

interface AdminCourseDetailPanelProps {
  messages: AppMessages;
  detail: AdminCourseDetail;
  submittingAction: AdminCourseSubmittingAction;
  activeLectureId: string | null;
  onValidationError: (message: string) => void;
  onClearFeedback: () => void;
  onApprove: () => void;
  onReject: (reason: string) => void;
  onUnpublishCourse: (reason: string | null) => void;
  onRepublishCourse: () => void;
  onUnpublishLecture: (lectureId: string, reason: string | null) => void;
  onRepublishLecture: (lectureId: string) => void;
}

function renderActor(actor: AdminCourseActor): React.JSX.Element {
  if (actor.displayName) {
    return <span className="font-bold">{actor.displayName}</span>;
  }
  return (
    <bdi dir="ltr" className="tabular-nums font-mono font-bold">
      {actor.email ?? actor.id}
    </bdi>
  );
}

function MetadataTimestamp({
  label,
  value,
}: {
  label: string;
  value: string | null;
}): React.JSX.Element | null {
  if (!value) {
    return null;
  }
  return (
    <div className="rounded-xl bg-subtle p-3">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="mt-1 font-mono text-sm font-medium">
        <bdi dir="ltr" className="tabular-nums">
          {formatLocalizedTimestamp(value)}
        </bdi>
      </dd>
    </div>
  );
}

export function AdminCourseDetailPanel({
  messages,
  detail,
  submittingAction,
  activeLectureId,
  onValidationError,
  onClearFeedback,
  onApprove,
  onReject,
  onUnpublishCourse,
  onRepublishCourse,
  onUnpublishLecture,
  onRepublishLecture,
}: AdminCourseDetailPanelProps): React.JSX.Element {
  const copy = messages.adminCourses;
  const detailCopy = copy.detail;
  const actionsCopy = copy.actions;
  const systemLabel =
    messages.teacherCourses.systemLabels[detail.subjectOffering.track.system];

  const [rejectionReason, setRejectionReason] = useState('');
  const [courseUnpublishReason, setCourseUnpublishReason] = useState('');
  const [lectureReasons, setLectureReasons] = useState<Record<string, string>>(
    {},
  );

  const isBusy = submittingAction !== null;
  const rejectFieldId = `admin-course-reject-reason-${detail.id}`;
  const unpublishFieldId = `admin-course-unpublish-reason-${detail.id}`;

  const handleRejectClick = () => {
    const parsed = rejectCourseInputSchema.safeParse({
      reason: rejectionReason,
    });
    if (!parsed.success) {
      onValidationError(copy.errors.rejectionReasonRequired);
      return;
    }
    onReject(parsed.data.reason);
  };

  const handleCourseUnpublishClick = () => {
    const parsed = adminUnpublishReasonInputSchema.safeParse({
      reason: courseUnpublishReason,
    });
    if (!parsed.success) {
      onValidationError(
        parsed.error.issues[0]?.message ?? copy.errors.actionFailed,
      );
      return;
    }
    onUnpublishCourse(parsed.data.reason ?? null);
  };

  const handleLectureUnpublishClick = (lectureId: string) => {
    const parsed = adminUnpublishReasonInputSchema.safeParse({
      reason: lectureReasons[lectureId] ?? '',
    });
    if (!parsed.success) {
      onValidationError(
        parsed.error.issues[0]?.message ?? copy.errors.actionFailed,
      );
      return;
    }
    onUnpublishLecture(lectureId, parsed.data.reason ?? null);
  };

  return (
    <div className="space-y-6 rounded-2xl border border-line bg-canvas p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div className="space-y-1">
          <h3 className="text-lg font-extrabold">{detail.title}</h3>
          <p className="text-sm font-medium text-muted">
            {detail.subjectOffering.subject.nameAr} —{' '}
            {detail.subjectOffering.grade.nameAr} —{' '}
            {detail.subjectOffering.track.nameAr}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={ADMIN_COURSE_STATUS_BADGE_VARIANT[detail.status]}>
            {copy.statuses[detail.status]}
          </Badge>
          {detail.status === 'PUBLISHED' ? (
            <Link
              href={`/courses/${detail.id}`}
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              <span>{detailCopy.openPublicPageCta}</span>
              <ExternalLink
                className="h-4 w-4 shrink-0 rtl:scale-x-[-1]"
                aria-hidden="true"
              />
            </Link>
          ) : null}
        </div>
      </div>

      <section
        aria-labelledby={`admin-course-detail-heading-${detail.id}`}
        className="space-y-4"
      >
        <h4
          id={`admin-course-detail-heading-${detail.id}`}
          className="text-sm font-bold"
        >
          {detailCopy.courseHeading}
        </h4>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-subtle p-3">
            <dt className="text-xs font-semibold text-muted">
              {detailCopy.teacherLabel}
            </dt>
            <dd className="mt-1 text-sm font-bold">
              {detail.teacher.displayName ?? copy.queue.unnamedTeacher}
            </dd>
          </div>

          <div className="rounded-xl bg-subtle p-3">
            <dt className="text-xs font-semibold text-muted">
              {detailCopy.emailLabel}
            </dt>
            <dd className="mt-1 font-mono text-sm font-medium">
              {detail.teacher.email ? (
                <bdi dir="ltr" className="tabular-nums">
                  {detail.teacher.email}
                </bdi>
              ) : (
                '—'
              )}
            </dd>
          </div>

          <div className="rounded-xl bg-subtle p-3">
            <dt className="text-xs font-semibold text-muted">
              {detailCopy.approvedCountLabel}
            </dt>
            <dd className="mt-1 text-sm font-bold">
              <bdi dir="ltr" className="tabular-nums">
                {detail.teacherApprovedCoursesCount} /{' '}
                {COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD}
              </bdi>
            </dd>
          </div>

          <div className="rounded-xl bg-subtle p-3">
            <dt className="text-xs font-semibold text-muted">
              {detailCopy.offeringLabel}
            </dt>
            <dd className="mt-1 text-sm font-bold">
              {detail.subjectOffering.subject.nameAr} —{' '}
              {detail.subjectOffering.grade.nameAr} —{' '}
              {detail.subjectOffering.track.nameAr}
            </dd>
          </div>

          <div className="rounded-xl bg-subtle p-3">
            <dt className="text-xs font-semibold text-muted">
              {detailCopy.academicYearLabel}
            </dt>
            <dd className="mt-1 font-mono text-sm font-bold">
              <bdi dir="ltr" className="tabular-nums">
                {detail.academicYear}
              </bdi>
            </dd>
          </div>

          <div className="rounded-xl bg-subtle p-3">
            <dt className="text-xs font-semibold text-muted">
              {detailCopy.systemLabel}
            </dt>
            <dd className="mt-1 text-sm font-bold">{systemLabel}</dd>
          </div>

          <MetadataTimestamp
            label={detailCopy.submittedAtLabel}
            value={detail.submittedAt}
          />
          <MetadataTimestamp
            label={detailCopy.reviewedAtLabel}
            value={detail.reviewedAt}
          />
          <MetadataTimestamp
            label={detailCopy.adminApprovedAtLabel}
            value={detail.adminApprovedAt}
          />
          <MetadataTimestamp
            label={detailCopy.publishedAtLabel}
            value={detail.publishedAt}
          />
          <MetadataTimestamp
            label={detailCopy.unpublishedAtLabel}
            value={detail.unpublishedAt}
          />

          {detail.reviewedBy ? (
            <div className="rounded-xl bg-subtle p-3">
              <dt className="text-xs font-semibold text-muted">
                {detailCopy.reviewedByLabel}
              </dt>
              <dd className="mt-1 text-sm">{renderActor(detail.reviewedBy)}</dd>
            </div>
          ) : null}

          {detail.unpublishedBy ? (
            <div className="rounded-xl bg-subtle p-3">
              <dt className="text-xs font-semibold text-muted">
                {detailCopy.unpublishedByLabel}
              </dt>
              <dd className="mt-1 text-sm">
                {renderActor(detail.unpublishedBy)}
              </dd>
            </div>
          ) : null}
        </dl>

        <div className="rounded-xl bg-subtle p-3.5">
          <p className="text-xs font-semibold text-muted">
            {detailCopy.descriptionLabel}
          </p>
          <p className="mt-1 text-sm leading-relaxed">
            {detail.description?.trim()
              ? detail.description
              : detailCopy.noDescriptionLabel}
          </p>
        </div>

        {detail.rejectionReason ? (
          <div className="space-y-1 rounded-xl bg-tint p-3.5 text-accent">
            <p className="text-xs font-extrabold">
              {detailCopy.rejectionReasonLabel}
            </p>
            <p className="text-sm font-bold leading-relaxed">
              {detail.rejectionReason}
            </p>
          </div>
        ) : null}

        {detail.unpublishReason ? (
          <div className="space-y-1 rounded-xl bg-tint p-3.5 text-accent">
            <p className="text-xs font-extrabold">
              {detailCopy.unpublishReasonLabel}
            </p>
            <p className="text-sm font-bold leading-relaxed">
              {detail.unpublishReason}
            </p>
          </div>
        ) : null}
      </section>

      {detail.status === 'IN_REVIEW' ||
      detail.status === 'PUBLISHED' ||
      detail.status === 'UNPUBLISHED' ? (
        <section
          aria-labelledby={`admin-course-actions-heading-${detail.id}`}
          className="space-y-4 border-t border-line pt-5"
        >
          <h4
            id={`admin-course-actions-heading-${detail.id}`}
            className="text-sm font-bold"
          >
            {actionsCopy.decisionHeading}
          </h4>

          {detail.status === 'IN_REVIEW' ? (
            <div className="space-y-4">
              <Button
                type="button"
                disabled={isBusy}
                onClick={onApprove}
                className="w-full sm:w-auto"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {submittingAction === 'approve'
                    ? actionsCopy.approvingLabel
                    : actionsCopy.approveCta}
                </span>
              </Button>

              <div className="space-y-3 border-t border-line pt-4">
                <h5 className="text-sm font-bold">
                  {actionsCopy.rejectHeading}
                </h5>
                <div>
                  <label
                    htmlFor={rejectFieldId}
                    className="mb-1.5 block text-sm font-semibold text-muted"
                  >
                    {actionsCopy.rejectionReasonLabel}
                  </label>
                  <textarea
                    id={rejectFieldId}
                    rows={3}
                    maxLength={MAX_COURSE_MODERATION_REASON_LENGTH}
                    value={rejectionReason}
                    disabled={isBusy}
                    placeholder={actionsCopy.rejectionReasonPlaceholder}
                    onChange={(event) => {
                      onClearFeedback();
                      setRejectionReason(event.target.value);
                    }}
                    className={cn(adminFieldClassName, 'min-h-24')}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy}
                  onClick={handleRejectClick}
                >
                  <ShieldX className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {submittingAction === 'reject'
                      ? actionsCopy.rejectingLabel
                      : actionsCopy.rejectCta}
                  </span>
                </Button>
              </div>
            </div>
          ) : null}

          {detail.status === 'PUBLISHED' ? (
            <div className="space-y-3">
              <h5 className="text-sm font-bold">
                {actionsCopy.unpublishHeading}
              </h5>
              <div>
                <label
                  htmlFor={unpublishFieldId}
                  className="mb-1.5 block text-sm font-semibold text-muted"
                >
                  {actionsCopy.unpublishReasonLabel}
                </label>
                <textarea
                  id={unpublishFieldId}
                  rows={2}
                  maxLength={MAX_COURSE_MODERATION_REASON_LENGTH}
                  value={courseUnpublishReason}
                  disabled={isBusy}
                  placeholder={actionsCopy.unpublishReasonPlaceholder}
                  onChange={(event) => {
                    onClearFeedback();
                    setCourseUnpublishReason(event.target.value);
                  }}
                  className={cn(adminFieldClassName, 'min-h-20')}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={handleCourseUnpublishClick}
              >
                <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {submittingAction === 'unpublishCourse'
                    ? actionsCopy.unpublishingLabel
                    : actionsCopy.unpublishCta}
                </span>
              </Button>
            </div>
          ) : null}

          {detail.status === 'UNPUBLISHED' ? (
            <Button type="button" disabled={isBusy} onClick={onRepublishCourse}>
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {submittingAction === 'republishCourse'
                  ? actionsCopy.republishingLabel
                  : actionsCopy.republishCta}
              </span>
            </Button>
          ) : null}
        </section>
      ) : null}

      <section
        aria-labelledby={`admin-course-outline-heading-${detail.id}`}
        className="space-y-4 border-t border-line pt-5"
      >
        <h4
          id={`admin-course-outline-heading-${detail.id}`}
          className="text-sm font-bold"
        >
          {detailCopy.outlineHeading}
        </h4>

        {detail.sections.length === 0 ? (
          <p className="text-sm font-medium text-muted">
            {detailCopy.emptyOutline}
          </p>
        ) : (
          <div className="divide-y divide-line">
            {detail.sections.map((section) => (
              <div
                key={section.id}
                className="space-y-3 py-4 first:pt-0 last:pb-0"
              >
                <h5 className="text-sm font-extrabold">{section.title}</h5>

                {section.lectures.length === 0 ? (
                  <p className="text-sm text-muted">
                    {detailCopy.emptySectionLectures}
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {section.lectures.map((lecture) => {
                      const isUnpublishingThis =
                        submittingAction === 'unpublishLecture' &&
                        activeLectureId === lecture.id;
                      const isRepublishingThis =
                        submittingAction === 'republishLecture' &&
                        activeLectureId === lecture.id;

                      return (
                        <li key={lecture.id} className="space-y-2.5 py-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-bold">
                              {lecture.title}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              {lecture.isFree ? (
                                <Badge variant="default">
                                  {detailCopy.freePreviewBadge}
                                </Badge>
                              ) : (
                                <Badge variant="default">
                                  <bdi dir="ltr" className="tabular-nums">
                                    {lecture.pricePiasters !== null
                                      ? formatPiastersToEgpString(
                                          lecture.pricePiasters,
                                        )
                                      : '0'}
                                  </bdi>{' '}
                                  {detailCopy.currencyUnit}
                                </Badge>
                              )}

                              <span className="text-xs font-semibold text-muted">
                                {detailCopy.lectureItemsCountLabel}:{' '}
                                <bdi
                                  dir="ltr"
                                  className="tabular-nums text-ink"
                                >
                                  {lecture.items.length}
                                </bdi>
                              </span>

                              <Badge
                                variant={
                                  lecture.isPublished ? 'accent' : 'alert'
                                }
                              >
                                {lecture.isPublished
                                  ? detailCopy.lecturePublishedBadge
                                  : detailCopy.lectureUnpublishedBadge}
                              </Badge>
                            </div>
                          </div>

                          {!lecture.isPublished && lecture.unpublishReason ? (
                            <p className="rounded-xl bg-tint px-3 py-2 text-xs font-bold text-accent">
                              {detailCopy.unpublishReasonLabel}:{' '}
                              {lecture.unpublishReason}
                            </p>
                          ) : null}

                          {lecture.isPublished ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                aria-label={`${detailCopy.unpublishReasonPlaceholder}: ${lecture.title}`}
                                placeholder={
                                  detailCopy.unpublishReasonPlaceholder
                                }
                                maxLength={MAX_COURSE_MODERATION_REASON_LENGTH}
                                value={lectureReasons[lecture.id] ?? ''}
                                disabled={isBusy}
                                onChange={(event) => {
                                  onClearFeedback();
                                  const nextValue = event.target.value;
                                  setLectureReasons((prev) => ({
                                    ...prev,
                                    [lecture.id]: nextValue,
                                  }));
                                }}
                                className={cn(
                                  adminFieldClassName,
                                  'min-w-48 flex-1',
                                )}
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={`${detailCopy.unpublishLectureCta}: ${lecture.title}`}
                                disabled={isBusy}
                                onClick={() =>
                                  handleLectureUnpublishClick(lecture.id)
                                }
                              >
                                <Ban
                                  className="h-4 w-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  {isUnpublishingThis
                                    ? detailCopy.unpublishingLectureLabel
                                    : detailCopy.unpublishLectureCta}
                                </span>
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              aria-label={`${detailCopy.republishLectureCta}: ${lecture.title}`}
                              disabled={isBusy}
                              onClick={() => onRepublishLecture(lecture.id)}
                            >
                              <RotateCcw
                                className="h-4 w-4 shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                {isRepublishingThis
                                  ? detailCopy.republishingLectureLabel
                                  : detailCopy.republishLectureCta}
                              </span>
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
