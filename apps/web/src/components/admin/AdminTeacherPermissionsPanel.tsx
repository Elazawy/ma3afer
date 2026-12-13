'use client';

import { useState } from 'react';
import type {
  AdminApprovedTeacherSummary,
  TeachingCatalogResponse,
  TeachingPermissionItem,
} from '@ma3afer/shared';
import { BookOpenCheck, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { cn } from '@/lib/utils';
import { selectionPairKey } from './AdminTeacherApplicationDetailPanel';
import { adminFieldClassName } from './catalog-form-helpers';

interface AdminTeacherPermissionsPanelProps {
  messages: AppMessages;
  teacher: AdminApprovedTeacherSummary;
  permissions: readonly TeachingPermissionItem[];
  catalog: TeachingCatalogResponse | null;
  catalogError: string | null;
  onRetryCatalog: () => void;
  busyAction: 'grant' | 'revoke' | null;
  onValidationError: (message: string) => void;
  onClearFeedback: () => void;
  onGrant: (subjectId: string, gradeId: string) => Promise<boolean>;
  onRevoke: (permissionId: string) => Promise<void>;
}

export function AdminTeacherPermissionsPanel({
  messages,
  teacher,
  permissions,
  catalog,
  catalogError,
  onRetryCatalog,
  busyAction,
  onValidationError,
  onClearFeedback,
  onGrant,
  onRevoke,
}: AdminTeacherPermissionsPanelProps): React.JSX.Element {
  const copy = messages.adminTeachingPermissions;
  const detailCopy = copy.detail;
  const grantCopy = copy.grantForm;
  const revokeCopy = copy.revoke;

  const [selectedGradeId, setSelectedGradeId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);

  const isBusy = busyAction !== null;
  const approvedAt = teacher.approvedAt
    ? formatLocalizedTimestamp(teacher.approvedAt)
    : null;

  const grantedKeys = new Set(
    permissions.map((perm) => selectionPairKey(perm.subjectId, perm.gradeId)),
  );

  const grades = catalog?.grades ?? [];
  const selectedGrade =
    grades.find((grade) => grade.id === selectedGradeId) ?? null;
  const availableSubjects = selectedGrade?.subjects ?? [];

  const handleGradeChange = (nextGradeId: string) => {
    onClearFeedback();
    setSelectedGradeId(nextGradeId);
    setSelectedSubjectId('');
  };

  const handleSubjectChange = (nextSubjectId: string) => {
    onClearFeedback();
    setSelectedSubjectId(nextSubjectId);
  };

  const handleGrantSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onClearFeedback();

    if (!selectedGradeId || !selectedSubjectId) {
      onValidationError(copy.errors.selectionRequired);
      return;
    }

    if (grantedKeys.has(selectionPairKey(selectedSubjectId, selectedGradeId))) {
      onValidationError(copy.errors.alreadyGranted);
      return;
    }

    const succeeded = await onGrant(selectedSubjectId, selectedGradeId);
    if (succeeded) {
      setSelectedSubjectId('');
    }
  };

  const handleConfirmRevoke = async (permissionId: string) => {
    await onRevoke(permissionId);
    setConfirmRevokeId((current) =>
      current === permissionId ? null : current,
    );
  };

  return (
    <div className="space-y-6 rounded-2xl border border-line bg-canvas p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 text-lg font-extrabold">
            <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {teacher.displayName ?? copy.teacherList.unnamedTeacher}
            </span>
          </h3>
          {teacher.email ? (
            <p className="font-mono text-sm font-medium">
              <bdi dir="ltr" className="tabular-nums">
                {teacher.email}
              </bdi>
            </p>
          ) : null}
        </div>
        <Badge variant="ink">
          {detailCopy.activePermissionsCountLabel}:{' '}
          <bdi dir="ltr" className="tabular-nums">
            {permissions.length}
          </bdi>
        </Badge>
      </div>

      <section
        aria-labelledby="admin-teacher-summary-heading"
        className="space-y-3"
      >
        <h4 id="admin-teacher-summary-heading" className="text-sm font-bold">
          {detailCopy.teacherHeading}
        </h4>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-subtle p-3">
            <dt className="text-sm font-semibold text-muted">
              {detailCopy.emailLabel}
            </dt>
            <dd className="mt-1 font-mono text-sm font-medium">
              <bdi dir="ltr" className="tabular-nums">
                {teacher.email ?? '—'}
              </bdi>
            </dd>
          </div>

          <div className="rounded-2xl border border-line bg-subtle p-3">
            <dt className="text-sm font-semibold text-muted">
              {detailCopy.phoneLabel}
            </dt>
            <dd className="mt-1 font-mono text-sm font-medium">
              <bdi dir="ltr" className="tabular-nums">
                {teacher.phone ?? '—'}
              </bdi>
            </dd>
          </div>

          <div className="rounded-2xl border border-line bg-subtle p-3">
            <dt className="text-sm font-semibold text-muted">
              {detailCopy.approvedAtLabel}
            </dt>
            <dd className="mt-1 font-mono text-sm font-medium">
              <bdi dir="ltr" className="tabular-nums">
                {approvedAt ?? '—'}
              </bdi>
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="admin-active-permissions-heading"
        className="space-y-3 border-t border-line pt-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4
            id="admin-active-permissions-heading"
            className="flex items-center gap-2 text-base font-extrabold"
          >
            <BookOpenCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{detailCopy.activePermissionsHeading}</span>
          </h4>
          <Badge variant="accent">
            <bdi dir="ltr" className="tabular-nums">
              {permissions.length}
            </bdi>
          </Badge>
        </div>

        {permissions.length === 0 ? (
          <p className="rounded-2xl border border-line bg-subtle p-4 text-sm font-bold">
            {detailCopy.emptyPermissions}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {permissions.map((permission) => {
              const grantedAt = formatLocalizedTimestamp(permission.grantedAt);
              const isConfirming = confirmRevokeId === permission.id;

              return (
                <li
                  key={permission.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-subtle p-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">
                        {permission.subject.nameAr}
                      </span>
                      <Badge variant="accent">{permission.grade.nameAr}</Badge>
                    </div>
                    {grantedAt ? (
                      <p className="text-sm font-medium">
                        {detailCopy.grantedAtLabel}:{' '}
                        <bdi
                          dir="ltr"
                          className="tabular-nums font-mono font-bold"
                        >
                          {grantedAt}
                        </bdi>
                      </p>
                    ) : null}
                  </div>

                  {isConfirming ? (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-tint text-accent px-3 py-1.5">
                      <span className="text-sm font-semibold text-muted">
                        {revokeCopy.confirmRevokeLabel}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="inverted"
                        disabled={isBusy}
                        onClick={() => void handleConfirmRevoke(permission.id)}
                      >
                        {busyAction === 'revoke'
                          ? revokeCopy.revokingLabel
                          : revokeCopy.confirmRevokeAction}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => {
                          onClearFeedback();
                          setConfirmRevokeId(null);
                        }}
                      >
                        {revokeCopy.cancelCta}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => {
                        onClearFeedback();
                        setConfirmRevokeId(permission.id);
                      }}
                    >
                      <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{revokeCopy.revokeCta}</span>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="admin-grant-permission-heading"
        className="space-y-4 border-t border-line pt-5"
      >
        <div className="space-y-1">
          <h4
            id="admin-grant-permission-heading"
            className="text-base font-extrabold"
          >
            {grantCopy.heading}
          </h4>
          <p className="text-xs font-medium leading-loose">{grantCopy.hint}</p>
        </div>

        {catalogError ? (
          <div className="space-y-3 rounded-2xl border border-transparent bg-tint p-4 text-accent">
            <p role="alert" className="text-sm font-bold">
              {catalogError}
            </p>
            <Button
              type="button"
              size="sm"
              variant="inverted"
              onClick={onRetryCatalog}
            >
              {messages.workspace.retryCta}
            </Button>
          </div>
        ) : grades.length === 0 ? (
          <p className="rounded-2xl border border-line bg-subtle p-4 text-sm font-medium">
            {grantCopy.emptyCatalogHint}
          </p>
        ) : (
          <form
            onSubmit={(e) => void handleGrantSubmit(e)}
            className="space-y-4 rounded-2xl border border-line bg-subtle p-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`grant-grade-${teacher.id}`}
                  className="mb-1.5 block text-sm font-semibold text-muted"
                >
                  {grantCopy.gradeLabel}
                </label>
                <select
                  id={`grant-grade-${teacher.id}`}
                  value={selectedGradeId}
                  disabled={isBusy}
                  onChange={(e) => handleGradeChange(e.target.value)}
                  className={cn(adminFieldClassName, 'disabled:opacity-60')}
                >
                  <option value="">{grantCopy.selectGradePlaceholder}</option>
                  {grades.map((grade) => (
                    <option key={grade.id} value={grade.id}>
                      {grade.nameAr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor={`grant-subject-${teacher.id}`}
                  className="mb-1.5 block text-sm font-semibold text-muted"
                >
                  {grantCopy.subjectLabel}
                </label>
                <select
                  id={`grant-subject-${teacher.id}`}
                  value={selectedSubjectId}
                  disabled={
                    isBusy || !selectedGrade || availableSubjects.length === 0
                  }
                  onChange={(e) => handleSubjectChange(e.target.value)}
                  className={cn(adminFieldClassName, 'disabled:opacity-60')}
                >
                  <option value="">{grantCopy.selectSubjectPlaceholder}</option>
                  {availableSubjects.map((subject) => {
                    const alreadyGranted = grantedKeys.has(
                      selectionPairKey(subject.id, selectedGradeId),
                    );
                    return (
                      <option
                        key={subject.id}
                        value={subject.id}
                        disabled={alreadyGranted}
                      >
                        {alreadyGranted
                          ? `${subject.nameAr} (${grantCopy.alreadyGrantedTag})`
                          : subject.nameAr}
                      </option>
                    );
                  })}
                </select>
                {selectedGrade && availableSubjects.length === 0 ? (
                  <p className="mt-1 text-sm font-medium">
                    {grantCopy.noSubjectsForGradeHint}
                  </p>
                ) : null}
              </div>
            </div>

            <Button
              type="submit"
              disabled={isBusy}
              className="w-full sm:w-auto"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {busyAction === 'grant'
                  ? grantCopy.submittingLabel
                  : grantCopy.submitCta}
              </span>
            </Button>
          </form>
        )}
      </section>
    </div>
  );
}
