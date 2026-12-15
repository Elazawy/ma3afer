'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AdminCourseCounts,
  AdminCourseDetail,
  AdminCourseDetailResponse,
  AdminCourseFilterStatus,
  AdminCourseSummary,
} from '@ma3afer/shared';
import {
  ADMIN_COURSE_FILTER_STATUSES,
  COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD,
} from '@ma3afer/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import {
  approveAdminCourse,
  fetchAdminCourseDetail,
  fetchAdminCourses,
  rejectAdminCourse,
  republishAdminCourse,
  republishAdminCourseLecture,
  unpublishAdminCourse,
  unpublishAdminCourseLecture,
  type AdminCourseApiResult,
} from '@/lib/api/admin-courses';
import { cn } from '@/lib/utils';
import {
  ADMIN_COURSE_STATUS_BADGE_VARIANT,
  AdminCourseDetailPanel,
  type AdminCourseSubmittingAction,
} from './AdminCourseDetailPanel';

interface AdminCoursesWorkspaceProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type QueueState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | {
      kind: 'ready';
      courses: AdminCourseSummary[];
      counts: AdminCourseCounts;
    };

type DetailState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; detail: AdminCourseDetail };

function countForStatus(
  counts: AdminCourseCounts,
  status: AdminCourseFilterStatus,
): number {
  switch (status) {
    case 'IN_REVIEW':
      return counts.inReview;
    case 'PUBLISHED':
      return counts.published;
    case 'REJECTED':
      return counts.rejected;
    case 'UNPUBLISHED':
      return counts.unpublished;
  }
}

export function AdminCoursesWorkspace({
  messages,
  apiBaseUrl,
}: AdminCoursesWorkspaceProps): React.JSX.Element {
  const copy = messages.adminCourses;

  const [statusFilter, setStatusFilter] =
    useState<AdminCourseFilterStatus>('IN_REVIEW');
  const [queueState, setQueueState] = useState<QueueState>({ kind: 'loading' });
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [detailState, setDetailState] = useState<DetailState>({ kind: 'idle' });
  const [submittingAction, setSubmittingAction] =
    useState<AdminCourseSubmittingAction>(null);
  const [activeLectureId, setActiveLectureId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const detailRequestId = useRef(0);
  const queueRequestId = useRef(0);

  const loadQueue = useCallback(
    async (targetStatus: AdminCourseFilterStatus): Promise<QueueState> => {
      const result = await fetchAdminCourses(
        { status: targetStatus },
        { baseUrl: apiBaseUrl },
      );
      if (!result.ok) {
        return {
          kind: 'error',
          message:
            result.status === 0
              ? copy.errors.networkError
              : (result.message ?? copy.loadError),
        };
      }
      return {
        kind: 'ready',
        courses: result.data.courses,
        counts: result.data.counts,
      };
    },
    [apiBaseUrl, copy.errors.networkError, copy.loadError],
  );

  useEffect(() => {
    let active = true;
    const requestId = ++queueRequestId.current;
    void loadQueue(statusFilter).then((next) => {
      if (active && requestId === queueRequestId.current) {
        setQueueState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [loadQueue, statusFilter]);

  const clearFeedback = useCallback(() => {
    setActionError(null);
    setNotice(null);
  }, []);

  const handleOpenCourse = useCallback(
    async (courseId: string) => {
      const requestId = ++detailRequestId.current;
      setSelectedCourseId(courseId);
      setDetailState({ kind: 'loading' });
      setActionError(null);
      setNotice(null);

      const result = await fetchAdminCourseDetail(courseId, {
        baseUrl: apiBaseUrl,
      });
      if (requestId !== detailRequestId.current) {
        return;
      }
      if (!result.ok) {
        setDetailState({
          kind: 'error',
          message:
            result.status === 0
              ? copy.errors.networkError
              : (result.message ?? copy.detailLoadError),
        });
        return;
      }

      setDetailState({ kind: 'ready', detail: result.data.course });
    },
    [apiBaseUrl, copy.detailLoadError, copy.errors.networkError],
  );

  const runCourseMutation = async (
    actionKind: Exclude<AdminCourseSubmittingAction, null>,
    lectureId: string | null,
    mutate: () => Promise<AdminCourseApiResult<AdminCourseDetailResponse>>,
    successNotice: string,
  ): Promise<void> => {
    const mutationRequestId = ++queueRequestId.current;
    const activeFilter = statusFilter;
    clearFeedback();
    setSubmittingAction(actionKind);
    setActiveLectureId(lectureId);
    try {
      const result = await mutate();
      if (mutationRequestId !== queueRequestId.current) {
        return;
      }
      if (!result.ok) {
        setActionError(
          result.status === 0
            ? copy.errors.networkError
            : (result.message ?? copy.errors.actionFailed),
        );
        return;
      }

      setDetailState({ kind: 'ready', detail: result.data.course });
      setNotice(successNotice);
      const nextQueue = await loadQueue(activeFilter);
      if (mutationRequestId !== queueRequestId.current) {
        return;
      }
      setQueueState(nextQueue);
    } finally {
      setSubmittingAction(null);
      setActiveLectureId(null);
    }
  };

  return (
    <section
      aria-labelledby="admin-courses-heading"
      className="space-y-6 rounded-2xl border border-line bg-canvas p-5 sm:p-6"
    >
      <div className="space-y-1">
        <h2 id="admin-courses-heading" className="text-xl font-extrabold">
          {copy.sectionTitle}
        </h2>
        <p className="text-sm text-muted">{copy.sectionSubtitle}</p>
      </div>

      <div
        role="tablist"
        aria-label={copy.sectionTitle}
        className="flex flex-wrap gap-2 border-b border-line pb-4"
      >
        {ADMIN_COURSE_FILTER_STATUSES.map((status) => {
          const isSelected = statusFilter === status;
          const count =
            queueState.kind === 'ready'
              ? countForStatus(queueState.counts, status)
              : null;
          return (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                detailRequestId.current += 1;
                queueRequestId.current += 1;
                setStatusFilter(status);
                setQueueState({ kind: 'loading' });
                setSelectedCourseId(null);
                setDetailState({ kind: 'idle' });
                clearFeedback();
              }}
              className="studio-tab"
            >
              <span>{copy.tabs[status]}</span>
              {count !== null ? (
                <Badge variant={isSelected ? 'accent' : 'ink'}>
                  <bdi dir="ltr" className="tabular-nums">
                    {count}
                  </bdi>
                </Badge>
              ) : null}
            </button>
          );
        })}
      </div>

      {actionError ? (
        <div
          role="alert"
          className="rounded-2xl border border-transparent bg-tint px-4 py-3 text-sm font-bold text-accent"
        >
          {actionError}
        </div>
      ) : null}

      {notice ? (
        <p
          role="status"
          className="rounded-2xl border border-transparent bg-tint px-4 py-3 text-sm font-bold text-accent"
        >
          {notice}
        </p>
      ) : null}

      {queueState.kind === 'loading' ? (
        <div
          role="status"
          aria-busy="true"
          className="rounded-2xl border border-line bg-subtle p-5 text-sm font-bold"
        >
          {copy.loadingMessage}
        </div>
      ) : null}

      {queueState.kind === 'error' ? (
        <div className="space-y-4 rounded-2xl border border-transparent bg-tint p-5 text-accent">
          <p role="alert" className="text-sm font-bold">
            {queueState.message}
          </p>
          <Button
            variant="inverted"
            onClick={() => {
              const retryRequestId = ++queueRequestId.current;
              setQueueState({ kind: 'loading' });
              void loadQueue(statusFilter).then((next) => {
                if (retryRequestId === queueRequestId.current) {
                  setQueueState(next);
                }
              });
            }}
          >
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {queueState.kind === 'ready' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {queueState.courses.length === 0 ? (
              <p className="rounded-2xl border border-line bg-subtle p-5 text-sm font-bold">
                {copy.emptyQueueMessage}
              </p>
            ) : (
              queueState.courses.map((item) => {
                const isActive = selectedCourseId === item.id;
                const formattedSubmittedAt = item.submittedAt
                  ? formatLocalizedTimestamp(item.submittedAt)
                  : null;

                return (
                  <article
                    key={item.id}
                    className={cn(
                      'space-y-3 rounded-2xl border border-line p-4',
                      isActive
                        ? 'border-accent bg-tint text-accent'
                        : 'bg-subtle text-ink',
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <h3 className="text-base font-extrabold">
                          {item.title}
                        </h3>
                        <p className="text-sm font-semibold">
                          {item.teacher.displayName ??
                            copy.queue.unnamedTeacher}
                        </p>
                      </div>
                      <Badge
                        variant={ADMIN_COURSE_STATUS_BADGE_VARIANT[item.status]}
                      >
                        {copy.statuses[item.status]}
                      </Badge>
                    </div>

                    <p className="text-sm font-medium">
                      {item.subjectOffering.subject.nameAr} —{' '}
                      {item.subjectOffering.grade.nameAr} —{' '}
                      {item.subjectOffering.track.nameAr} ·{' '}
                      <bdi dir="ltr" className="tabular-nums">
                        {item.academicYear}
                      </bdi>
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
                      <span>
                        {copy.queue.approvedCoursesLabel}:{' '}
                        <bdi dir="ltr" className="tabular-nums">
                          {item.teacherApprovedCoursesCount} /{' '}
                          {COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD}
                        </bdi>
                      </span>
                      <span>
                        · {copy.queue.sectionsLabel}:{' '}
                        <bdi dir="ltr" className="tabular-nums">
                          {item.sectionsCount}
                        </bdi>
                      </span>
                      <span>
                        · {copy.queue.lecturesLabel}:{' '}
                        <bdi dir="ltr" className="tabular-nums">
                          {item.lecturesCount}
                        </bdi>
                      </span>
                      {item.unpublishedLecturesCount > 0 ? (
                        <span>
                          · {copy.queue.unpublishedLecturesLabel}:{' '}
                          <bdi dir="ltr" className="tabular-nums">
                            {item.unpublishedLecturesCount}
                          </bdi>
                        </span>
                      ) : null}
                    </div>

                    {formattedSubmittedAt ? (
                      <p className="text-xs font-medium">
                        {copy.queue.submittedAtLabel}:{' '}
                        <bdi
                          dir="ltr"
                          className="tabular-nums font-mono font-bold"
                        >
                          {formattedSubmittedAt}
                        </bdi>
                      </p>
                    ) : null}

                    <Button
                      type="button"
                      variant={isActive ? 'inverted' : 'outline'}
                      size="sm"
                      onClick={() => void handleOpenCourse(item.id)}
                      className="w-full"
                    >
                      {copy.queue.openDetailCta}
                    </Button>
                  </article>
                );
              })
            )}
          </div>

          <div className="lg:col-span-7">
            {detailState.kind === 'idle' ? (
              <div className="rounded-2xl border border-line bg-subtle p-6 text-sm font-bold">
                {copy.selectPromptMessage}
              </div>
            ) : null}

            {detailState.kind === 'loading' ? (
              <div
                role="status"
                aria-busy="true"
                className="rounded-2xl border border-line bg-subtle p-6 text-sm font-bold"
              >
                {copy.loadingMessage}
              </div>
            ) : null}

            {detailState.kind === 'error' ? (
              <div className="rounded-2xl border border-transparent bg-tint p-5 text-accent">
                <p role="alert" className="text-sm font-bold">
                  {detailState.message}
                </p>
              </div>
            ) : null}

            {detailState.kind === 'ready' ? (
              <AdminCourseDetailPanel
                key={`${detailState.detail.id}:${detailState.detail.updatedAt}`}
                messages={messages}
                detail={detailState.detail}
                submittingAction={submittingAction}
                activeLectureId={activeLectureId}
                onValidationError={(message) => {
                  setNotice(null);
                  setActionError(message);
                }}
                onClearFeedback={clearFeedback}
                onApprove={() =>
                  void runCourseMutation(
                    'approve',
                    null,
                    () =>
                      approveAdminCourse(detailState.detail.id, {
                        baseUrl: apiBaseUrl,
                      }),
                    copy.notices.approvedSuccess,
                  )
                }
                onReject={(reason) =>
                  void runCourseMutation(
                    'reject',
                    null,
                    () =>
                      rejectAdminCourse(
                        detailState.detail.id,
                        { reason },
                        { baseUrl: apiBaseUrl },
                      ),
                    copy.notices.rejectedSuccess,
                  )
                }
                onUnpublishCourse={(reason) =>
                  void runCourseMutation(
                    'unpublishCourse',
                    null,
                    () =>
                      unpublishAdminCourse(
                        detailState.detail.id,
                        { reason },
                        { baseUrl: apiBaseUrl },
                      ),
                    copy.notices.unpublishedSuccess,
                  )
                }
                onRepublishCourse={() =>
                  void runCourseMutation(
                    'republishCourse',
                    null,
                    () =>
                      republishAdminCourse(detailState.detail.id, {
                        baseUrl: apiBaseUrl,
                      }),
                    copy.notices.republishedSuccess,
                  )
                }
                onUnpublishLecture={(lectureId, reason) =>
                  void runCourseMutation(
                    'unpublishLecture',
                    lectureId,
                    () =>
                      unpublishAdminCourseLecture(
                        detailState.detail.id,
                        lectureId,
                        { reason },
                        { baseUrl: apiBaseUrl },
                      ),
                    copy.notices.lectureUnpublishedSuccess,
                  )
                }
                onRepublishLecture={(lectureId) =>
                  void runCourseMutation(
                    'republishLecture',
                    lectureId,
                    () =>
                      republishAdminCourseLecture(
                        detailState.detail.id,
                        lectureId,
                        { baseUrl: apiBaseUrl },
                      ),
                    copy.notices.lectureRepublishedSuccess,
                  )
                }
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
