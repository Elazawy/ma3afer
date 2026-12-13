'use client';

import { useState } from 'react';
import type {
  AdminTeacherApplicationDetail,
  ApproveTeacherApplicationInput,
  TeacherApplicationSelectionInput,
  TeacherApplicationStatus,
} from '@ma3afer/shared';
import { CheckCircle2, ExternalLink, FileLock2, PhoneCall } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { getAdminNationalIdDownloadUrl } from '@/lib/api/admin-teacher-applications';
import { cn } from '@/lib/utils';
import { adminFieldClassName } from './catalog-form-helpers';

export const APPLICATION_STATUS_BADGE_VARIANT: Record<
  TeacherApplicationStatus,
  'default' | 'accent' | 'ink' | 'alert'
> = {
  DRAFT: 'default',
  SUBMITTED: 'ink',
  APPROVED: 'accent',
  REJECTED: 'alert',
};

interface AdminTeacherApplicationDetailPanelProps {
  messages: AppMessages;
  apiBaseUrl?: string;
  detail: AdminTeacherApplicationDetail;
  submittingAction: 'approve' | 'reject' | null;
  onValidationError: (message: string) => void;
  onClearFeedback: () => void;
  onApprove: (payload: ApproveTeacherApplicationInput) => void;
  onReject: (reason: string) => void;
  onManageTeachingPermissions?: (teacherId: string) => void;
}

export function selectionPairKey(subjectId: string, gradeId: string): string {
  return `${subjectId}:${gradeId}`;
}

export function buildSelectedPermissionsPayload(
  detail: AdminTeacherApplicationDetail,
  selectedKeys: ReadonlySet<string>,
): TeacherApplicationSelectionInput[] {
  return detail.requestedSelections
    .filter(
      (item) =>
        item.isCatalogValid &&
        selectedKeys.has(selectionPairKey(item.subjectId, item.gradeId)),
    )
    .map((item) => ({
      subjectId: item.subjectId,
      gradeId: item.gradeId,
    }));
}

export function AdminTeacherApplicationDetailPanel({
  messages,
  apiBaseUrl,
  detail,
  submittingAction,
  onValidationError,
  onClearFeedback,
  onApprove,
  onReject,
  onManageTeachingPermissions,
}: AdminTeacherApplicationDetailPanelProps): React.JSX.Element {
  const copy = messages.adminTeacherApplications;
  const detailCopy = copy.detail;
  const reviewCopy = copy.reviewForm;

  const [phoneVerified, setPhoneVerified] = useState(detail.phoneVerified);
  const [selectedPermissionKeys, setSelectedPermissionKeys] = useState<
    Set<string>
  >(
    () =>
      new Set(
        detail.requestedSelections
          .filter((item) => item.isCatalogValid)
          .map((item) => selectionPairKey(item.subjectId, item.gradeId)),
      ),
  );
  const [rejectionReason, setRejectionReason] = useState('');

  const submittedAt = detail.submittedAt
    ? formatLocalizedTimestamp(detail.submittedAt)
    : null;
  const reviewedAt = detail.reviewedAt
    ? formatLocalizedTimestamp(detail.reviewedAt)
    : null;
  const evidenceUrl = getAdminNationalIdDownloadUrl(detail.id, apiBaseUrl);

  const selectedPermissions = buildSelectedPermissionsPayload(
    detail,
    selectedPermissionKeys,
  );
  const isBusy = submittingAction !== null;

  const handleTogglePermission = (subjectId: string, gradeId: string) => {
    onClearFeedback();
    const key = selectionPairKey(subjectId, gradeId);
    setSelectedPermissionKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleApproveClick = () => {
    if (!phoneVerified) {
      onValidationError(copy.errors.phoneCheckRequired);
      return;
    }
    if (selectedPermissions.length === 0) {
      onValidationError(copy.errors.permissionRequired);
      return;
    }
    onApprove({ phoneVerified: true, permissions: selectedPermissions });
  };

  const handleRejectClick = () => {
    const trimmed = rejectionReason.trim();
    if (trimmed.length === 0) {
      onValidationError(copy.errors.rejectionReasonRequired);
      return;
    }
    onReject(trimmed);
  };

  return (
    <div className="space-y-6 rounded-2xl border border-line bg-canvas p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div className="space-y-1">
          <h3 className="text-lg font-extrabold">
            {detail.applicant.displayName ?? copy.queue.unnamedApplicant}
          </h3>
          {detail.applicant.email ? (
            <p className="font-mono text-sm font-medium">
              <bdi dir="ltr" className="tabular-nums">
                {detail.applicant.email}
              </bdi>
            </p>
          ) : null}
        </div>
        <Badge variant={APPLICATION_STATUS_BADGE_VARIANT[detail.status]}>
          {copy.statuses[detail.status]}
        </Badge>
      </div>

      <section
        aria-labelledby="admin-review-applicant-heading"
        className="space-y-4"
      >
        <h4 id="admin-review-applicant-heading" className="text-sm font-bold">
          {detailCopy.applicantHeading}
        </h4>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-subtle p-3">
            <dt className="text-sm font-semibold text-muted">
              {detailCopy.phoneLabel}
            </dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2">
              <bdi
                dir="ltr"
                className="tabular-nums font-mono text-sm font-bold"
              >
                {detail.phone ?? '—'}
              </bdi>
              {detail.phoneVerified ? (
                <Badge variant="accent">{copy.queue.phoneVerifiedBadge}</Badge>
              ) : null}
            </dd>
          </div>

          <div className="rounded-2xl border border-line bg-subtle p-3">
            <dt className="text-sm font-semibold text-muted">
              {detailCopy.yearsOfExperienceLabel}
            </dt>
            <dd className="mt-1 text-sm font-bold">
              {detail.yearsOfExperience !== null ? (
                <>
                  <bdi dir="ltr" className="tabular-nums">
                    {detail.yearsOfExperience}
                  </bdi>{' '}
                  {detailCopy.yearsUnit}
                </>
              ) : (
                '—'
              )}
            </dd>
          </div>

          {submittedAt ? (
            <div className="rounded-2xl border border-line bg-subtle p-3">
              <dt className="text-sm font-semibold text-muted">
                {detailCopy.submittedAtLabel}
              </dt>
              <dd className="mt-1 font-mono text-sm font-medium">
                <bdi dir="ltr" className="tabular-nums">
                  {submittedAt}
                </bdi>
              </dd>
            </div>
          ) : null}

          {reviewedAt ? (
            <div className="rounded-2xl border border-line bg-subtle p-3">
              <dt className="text-sm font-semibold text-muted">
                {detailCopy.reviewedAtLabel}
              </dt>
              <dd className="mt-1 font-mono text-sm font-medium">
                <bdi dir="ltr" className="tabular-nums">
                  {reviewedAt}
                </bdi>
              </dd>
            </div>
          ) : null}
        </dl>

        {detail.reviewedBy ? (
          <div className="rounded-2xl border border-line bg-subtle p-3 text-sm font-medium">
            <span>{detailCopy.reviewedByLabel}: </span>
            {detail.reviewedBy.displayName ? (
              <span className="font-extrabold">
                {detail.reviewedBy.displayName}
              </span>
            ) : (
              <bdi dir="ltr" className="tabular-nums font-mono font-bold">
                {detail.reviewedBy.email ?? detail.reviewedBy.id}
              </bdi>
            )}
          </div>
        ) : null}

        {detail.sampleVideoUrl ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-subtle p-3">
            <span className="text-sm font-semibold text-muted">
              {detailCopy.sampleVideoLabel}
            </span>
            <a
              href={detail.sampleVideoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            >
              <span>{detailCopy.openVideoCta}</span>
              <ExternalLink
                className="h-4 w-4 shrink-0 rtl:scale-x-[-1]"
                aria-hidden="true"
              />
            </a>
          </div>
        ) : null}

        <div className="space-y-3 rounded-2xl border border-line bg-subtle p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileLock2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-sm font-bold">
                {detailCopy.evidenceHeading}
              </span>
            </div>
          </div>
          <p className="text-sm font-medium">
            {detailCopy.evidencePrivacyNote}
          </p>
          {detail.nationalIdDocument ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-canvas px-3 py-2.5">
              <bdi dir="ltr" className="font-mono text-sm font-medium">
                {detail.nationalIdDocument.fileName}
              </bdi>
              <a
                href={evidenceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: 'default', size: 'sm' }),
                )}
              >
                <span>{detailCopy.openEvidenceCta}</span>
                <ExternalLink
                  className="h-4 w-4 shrink-0 rtl:scale-x-[-1]"
                  aria-hidden="true"
                />
              </a>
            </div>
          ) : (
            <p className="text-sm font-medium">{detailCopy.noEvidenceLabel}</p>
          )}
        </div>
      </section>

      {detail.status === 'SUBMITTED' ? (
        <section
          aria-labelledby="admin-review-decision-heading"
          className="space-y-5 border-t border-line pt-5"
        >
          <h4
            id="admin-review-decision-heading"
            className="text-base font-extrabold"
          >
            {reviewCopy.decisionHeading}
          </h4>

          <div className="text-accent space-y-2 rounded-2xl border border-transparent bg-tint p-4">
            <label className="flex cursor-pointer items-start gap-3 text-sm font-bold">
              <input
                type="checkbox"
                checked={phoneVerified}
                disabled={isBusy}
                onChange={(e) => {
                  onClearFeedback();
                  setPhoneVerified(e.target.checked);
                }}
                className="mt-1 h-4 w-4 shrink-0 accent-ink"
              />
              <span className="flex items-center gap-2">
                <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{reviewCopy.phoneVerifyLabel}</span>
              </span>
            </label>
            <p className="text-sm font-medium">{reviewCopy.phoneVerifyHint}</p>
          </div>

          <div className="space-y-3 rounded-2xl border border-line p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <p className="text-sm font-bold">
                  {reviewCopy.permissionsSelectHeading}
                </p>
                <p className="text-sm font-medium">
                  {reviewCopy.permissionsSelectHint}
                </p>
              </div>
              <Badge variant="ink">
                {reviewCopy.selectedPermissionsCountLabel}:{' '}
                <bdi dir="ltr" className="tabular-nums">
                  {selectedPermissions.length}
                </bdi>
              </Badge>
            </div>

            <div className="space-y-2">
              {detail.requestedSelections.map((selection) => {
                const key = selectionPairKey(
                  selection.subjectId,
                  selection.gradeId,
                );
                const checked =
                  selection.isCatalogValid && selectedPermissionKeys.has(key);

                return (
                  <label
                    key={key}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-2xl border border-line px-3 py-2.5 text-sm font-bold',
                      selection.isCatalogValid
                        ? 'cursor-pointer bg-subtle'
                        : 'border-accent bg-tint text-accent',
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!selection.isCatalogValid || isBusy}
                        onChange={() =>
                          handleTogglePermission(
                            selection.subjectId,
                            selection.gradeId,
                          )
                        }
                        className="h-4 w-4 shrink-0 accent-ink"
                      />
                      <span>
                        {selection.subject.nameAr} — {selection.grade.nameAr}
                      </span>
                    </span>
                    {!selection.isCatalogValid ? (
                      <Badge variant="alert">
                        {detailCopy.staleSelectionBadge}
                      </Badge>
                    ) : null}
                  </label>
                );
              })}
            </div>

            <Button
              type="button"
              disabled={isBusy}
              onClick={handleApproveClick}
              className="w-full"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {submittingAction === 'approve'
                  ? reviewCopy.approvingLabel
                  : reviewCopy.approveCta}
              </span>
            </Button>
          </div>

          <div className="space-y-3 rounded-2xl border border-line bg-subtle p-4">
            <h5 className="text-sm font-bold">{reviewCopy.rejectHeading}</h5>
            <div>
              <label
                htmlFor={`reject-reason-${detail.id}`}
                className="mb-1.5 block text-sm font-semibold text-muted"
              >
                {reviewCopy.rejectionReasonLabel}
              </label>
              <textarea
                id={`reject-reason-${detail.id}`}
                rows={3}
                value={rejectionReason}
                disabled={isBusy}
                onChange={(e) => {
                  onClearFeedback();
                  setRejectionReason(e.target.value);
                }}
                placeholder={reviewCopy.rejectionReasonPlaceholder}
                className={adminFieldClassName}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={handleRejectClick}
              className="w-full"
            >
              {submittingAction === 'reject'
                ? reviewCopy.rejectingLabel
                : reviewCopy.rejectCta}
            </Button>
          </div>
        </section>
      ) : (
        <section className="space-y-4 border-t border-line pt-5">
          {detail.status === 'REJECTED' && detail.rejectionReason ? (
            <div className="space-y-1 rounded-2xl border border-transparent bg-tint p-4 text-accent">
              <p className="text-sm font-semibold text-muted">
                {detailCopy.rejectionReasonLabel}
              </p>
              <p className="text-sm font-medium leading-loose">
                {detail.rejectionReason}
              </p>
            </div>
          ) : null}

          <div className="space-y-2 rounded-2xl border border-line p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold">
                {detailCopy.grantedPermissionsHeading}
              </h4>
              {detail.status === 'APPROVED' && onManageTeachingPermissions ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onManageTeachingPermissions(detail.applicant.id)
                  }
                >
                  {detailCopy.managePermissionsCta}
                </Button>
              ) : null}
            </div>
            {detail.grantedPermissions.length === 0 ? (
              <p className="text-sm font-medium">
                {detailCopy.noGrantedPermissions}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {detail.grantedPermissions.map((perm) => (
                  <Badge key={perm.id} variant="accent">
                    {perm.subject.nameAr} — {perm.grade.nameAr}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-2xl border border-line p-4">
            <h4 className="text-sm font-bold">
              {detailCopy.requestedSelectionsHeading}
            </h4>
            <div className="flex flex-wrap gap-2">
              {detail.requestedSelections.map((sel) => (
                <Badge
                  key={selectionPairKey(sel.subjectId, sel.gradeId)}
                  variant="ink"
                >
                  {sel.subject.nameAr} — {sel.grade.nameAr}
                </Badge>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
