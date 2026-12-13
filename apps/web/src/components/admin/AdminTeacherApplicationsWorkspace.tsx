'use client';

import { useCallback, useEffect, useState } from 'react';
import type {
  AdminTeacherApplicationCounts,
  AdminTeacherApplicationDetail,
  AdminTeacherApplicationFilterStatus,
  AdminTeacherApplicationSummary,
  ApproveTeacherApplicationInput,
} from '@ma3afer/shared';
import { ADMIN_TEACHER_APPLICATION_FILTER_STATUSES } from '@ma3afer/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import {
  approveAdminTeacherApplication,
  fetchAdminTeacherApplicationDetail,
  fetchAdminTeacherApplications,
  rejectAdminTeacherApplication,
} from '@/lib/api/admin-teacher-applications';
import { cn } from '@/lib/utils';
import {
  APPLICATION_STATUS_BADGE_VARIANT,
  AdminTeacherApplicationDetailPanel,
} from './AdminTeacherApplicationDetailPanel';

interface AdminTeacherApplicationsWorkspaceProps {
  messages: AppMessages;
  apiBaseUrl?: string;
  onManageTeachingPermissions?: (teacherId: string) => void;
}

type QueueState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | {
      kind: 'ready';
      applications: AdminTeacherApplicationSummary[];
      counts: AdminTeacherApplicationCounts;
    };

type DetailState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; detail: AdminTeacherApplicationDetail };

export function AdminTeacherApplicationsWorkspace({
  messages,
  apiBaseUrl,
  onManageTeachingPermissions,
}: AdminTeacherApplicationsWorkspaceProps): React.JSX.Element {
  const copy = messages.adminTeacherApplications;

  const [statusFilter, setStatusFilter] =
    useState<AdminTeacherApplicationFilterStatus>('SUBMITTED');
  const [queueState, setQueueState] = useState<QueueState>({ kind: 'loading' });
  const [selectedApplicationId, setSelectedApplicationId] = useState<
    string | null
  >(null);
  const [detailState, setDetailState] = useState<DetailState>({ kind: 'idle' });
  const [submittingAction, setSubmittingAction] = useState<
    'approve' | 'reject' | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadQueue = useCallback(
    async (targetStatus: AdminTeacherApplicationFilterStatus) => {
      const result = await fetchAdminTeacherApplications(
        { status: targetStatus },
        { baseUrl: apiBaseUrl },
      );
      if (!result.ok) {
        return {
          kind: 'error' as const,
          message:
            result.status === 0
              ? copy.errors.networkError
              : (result.message ?? copy.loadError),
        };
      }
      return {
        kind: 'ready' as const,
        applications: result.data.applications,
        counts: result.data.counts,
      };
    },
    [apiBaseUrl, copy.errors.networkError, copy.loadError],
  );

  useEffect(() => {
    let active = true;
    void loadQueue(statusFilter).then((next) => {
      if (active) {
        setQueueState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [loadQueue, statusFilter]);

  const handleOpenApplication = useCallback(
    async (applicationId: string) => {
      setSelectedApplicationId(applicationId);
      setDetailState({ kind: 'loading' });
      setActionError(null);
      setNotice(null);

      const result = await fetchAdminTeacherApplicationDetail(applicationId, {
        baseUrl: apiBaseUrl,
      });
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

      setDetailState({ kind: 'ready', detail: result.data.application });
    },
    [apiBaseUrl, copy.detailLoadError, copy.errors.networkError],
  );

  const clearFeedback = useCallback(() => {
    setActionError(null);
    setNotice(null);
  }, []);

  const handleApprove = async (
    applicationId: string,
    payload: ApproveTeacherApplicationInput,
  ) => {
    clearFeedback();
    setSubmittingAction('approve');
    try {
      const result = await approveAdminTeacherApplication(
        applicationId,
        payload,
        { baseUrl: apiBaseUrl },
      );
      if (!result.ok) {
        setActionError(
          result.status === 0
            ? copy.errors.networkError
            : (result.message ?? copy.errors.actionFailed),
        );
        return;
      }

      setDetailState({ kind: 'ready', detail: result.data.application });
      setNotice(copy.notices.approvedSuccess);
      setQueueState(await loadQueue(statusFilter));
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleReject = async (applicationId: string, reason: string) => {
    clearFeedback();
    setSubmittingAction('reject');
    try {
      const result = await rejectAdminTeacherApplication(
        applicationId,
        { reason },
        { baseUrl: apiBaseUrl },
      );
      if (!result.ok) {
        setActionError(
          result.status === 0
            ? copy.errors.networkError
            : (result.message ?? copy.errors.actionFailed),
        );
        return;
      }

      setDetailState({ kind: 'ready', detail: result.data.application });
      setNotice(copy.notices.rejectedSuccess);
      setQueueState(await loadQueue(statusFilter));
    } finally {
      setSubmittingAction(null);
    }
  };

  const countForStatus = (
    counts: AdminTeacherApplicationCounts,
    status: AdminTeacherApplicationFilterStatus,
  ): number => {
    if (status === 'SUBMITTED') {
      return counts.submitted;
    }
    if (status === 'APPROVED') {
      return counts.approved;
    }
    return counts.rejected;
  };

  return (
    <section
      aria-labelledby="admin-teacher-applications-title"
      className="space-y-6 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6"
    >
      <div className="space-y-2 border-b-2 border-[var(--color-border)] pb-4">
        <h2
          id="admin-teacher-applications-title"
          className="text-xl font-black"
        >
          {'// '}
          {copy.sectionTitle}
        </h2>
        <p className="max-w-[65ch] font-body text-sm font-bold leading-relaxed">
          {copy.sectionSubtitle}
        </p>
      </div>

      <div
        role="tablist"
        aria-label={copy.sectionTitle}
        className="flex flex-wrap gap-2 border-b-2 border-[var(--color-border)] pb-4"
      >
        {ADMIN_TEACHER_APPLICATION_FILTER_STATUSES.map((status) => {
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
                setStatusFilter(status);
                setQueueState({ kind: 'loading' });
                setSelectedApplicationId(null);
                setDetailState({ kind: 'idle' });
                setActionError(null);
                setNotice(null);
              }}
              className={cn(
                'inline-flex items-center gap-2 border-2 border-[var(--color-border)] px-4 py-2 text-sm font-black transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]',
                isSelected
                  ? 'bg-[var(--color-flare-slab)] text-[var(--color-cyan-display)]'
                  : 'bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-canvas-deep)]',
              )}
            >
              <span>{copy.tabs[status]}</span>
              {count !== null ? (
                <Badge variant={isSelected ? 'flare' : 'ink'}>
                  <bdi dir="ltr" className="tabular-telemetry">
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
          className="border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-4 py-3 font-body text-sm font-bold text-[var(--color-cyan-display)]"
        >
          {actionError}
        </div>
      ) : null}

      {notice ? (
        <p
          role="status"
          className="border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] px-4 py-3 font-body text-sm font-bold text-[var(--color-on-flare)]"
        >
          {notice}
        </p>
      ) : null}

      {queueState.kind === 'loading' ? (
        <div
          role="status"
          aria-busy="true"
          className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-5 font-body text-sm font-bold"
        >
          {copy.loadingMessage}
        </div>
      ) : null}

      {queueState.kind === 'error' ? (
        <div className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-5 text-[var(--color-cyan-display)]">
          <p role="alert" className="font-body text-sm font-bold">
            {queueState.message}
          </p>
          <Button
            variant="inverted"
            onClick={() => {
              setQueueState({ kind: 'loading' });
              void loadQueue(statusFilter).then(setQueueState);
            }}
          >
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {queueState.kind === 'ready' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {queueState.applications.length === 0 ? (
              <p className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-5 font-body text-sm font-bold">
                {copy.emptyQueueMessage}
              </p>
            ) : (
              queueState.applications.map((item) => {
                const isActive = selectedApplicationId === item.id;
                const timestamp =
                  item.status === 'SUBMITTED'
                    ? item.submittedAt
                    : (item.reviewedAt ?? item.submittedAt);
                const formattedTime = timestamp
                  ? formatLocalizedTimestamp(timestamp)
                  : null;

                return (
                  <article
                    key={item.id}
                    className={cn(
                      'space-y-3 border-2 border-[var(--color-border)] p-4',
                      isActive
                        ? 'flare-surface bg-[var(--color-flare-action)]'
                        : 'bg-[var(--color-canvas-deep)] text-[var(--color-ink)]',
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <h3 className="text-base font-black">
                          {item.applicant.displayName ??
                            copy.queue.unnamedApplicant}
                        </h3>
                        {item.applicant.email ? (
                          <p className="font-mono text-xs font-bold">
                            <bdi dir="ltr" className="tabular-telemetry">
                              {item.applicant.email}
                            </bdi>
                          </p>
                        ) : null}
                      </div>
                      <Badge
                        variant={APPLICATION_STATUS_BADGE_VARIANT[item.status]}
                      >
                        {copy.statuses[item.status]}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span>
                        {copy.queue.requestedCountLabel}:{' '}
                        <bdi dir="ltr" className="tabular-telemetry">
                          {item.requestedSelectionsCount}
                        </bdi>
                      </span>
                      {item.status === 'APPROVED' ? (
                        <span>
                          · {copy.queue.grantedCountLabel}:{' '}
                          <bdi dir="ltr" className="tabular-telemetry">
                            {item.grantedPermissionsCount}
                          </bdi>
                        </span>
                      ) : null}
                      {item.phoneVerified ? (
                        <Badge variant="default">
                          {copy.queue.phoneVerifiedBadge}
                        </Badge>
                      ) : null}
                    </div>

                    {formattedTime ? (
                      <p className="font-body text-xs font-bold">
                        {item.status === 'SUBMITTED'
                          ? copy.queue.submittedAtLabel
                          : copy.queue.reviewedAtLabel}
                        :{' '}
                        <bdi
                          dir="ltr"
                          className="tabular-telemetry font-mono font-bold"
                        >
                          {formattedTime}
                        </bdi>
                      </p>
                    ) : null}

                    <Button
                      type="button"
                      variant={isActive ? 'inverted' : 'outline'}
                      size="sm"
                      onClick={() => void handleOpenApplication(item.id)}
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
              <div className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-6 font-body text-sm font-bold">
                {copy.selectPromptMessage}
              </div>
            ) : null}

            {detailState.kind === 'loading' ? (
              <div
                role="status"
                aria-busy="true"
                className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-6 font-body text-sm font-bold"
              >
                {copy.loadingMessage}
              </div>
            ) : null}

            {detailState.kind === 'error' ? (
              <div className="border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-5 text-[var(--color-cyan-display)]">
                <p role="alert" className="font-body text-sm font-bold">
                  {detailState.message}
                </p>
              </div>
            ) : null}

            {detailState.kind === 'ready' ? (
              <AdminTeacherApplicationDetailPanel
                key={`${detailState.detail.id}:${detailState.detail.updatedAt}`}
                messages={messages}
                apiBaseUrl={apiBaseUrl}
                detail={detailState.detail}
                submittingAction={submittingAction}
                onValidationError={(message) => {
                  setNotice(null);
                  setActionError(message);
                }}
                onClearFeedback={clearFeedback}
                onApprove={(payload) =>
                  void handleApprove(detailState.detail.id, payload)
                }
                onReject={(reason) =>
                  void handleReject(detailState.detail.id, reason)
                }
                onManageTeachingPermissions={onManageTeachingPermissions}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
