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
    <div className="space-y-6 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[var(--color-border)] pb-4">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 text-lg font-black">
            <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {teacher.displayName ?? copy.teacherList.unnamedTeacher}
            </span>
          </h3>
          {teacher.email ? (
            <p className="font-mono text-xs font-bold">
              <bdi dir="ltr" className="tabular-telemetry">
                {teacher.email}
              </bdi>
            </p>
          ) : null}
        </div>
        <Badge variant="ink">
          {detailCopy.activePermissionsCountLabel}:{' '}
          <bdi dir="ltr" className="tabular-telemetry">
            {permissions.length}
          </bdi>
        </Badge>
      </div>

      <section
        aria-labelledby="admin-teacher-summary-heading"
        className="space-y-3"
      >
        <h4 id="admin-teacher-summary-heading" className="text-sm font-black">
          {'// '}
          {detailCopy.teacherHeading}
        </h4>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-3">
            <dt className="text-xs font-extrabold">{detailCopy.emailLabel}</dt>
            <dd className="mt-1 font-mono text-xs font-bold">
              <bdi dir="ltr" className="tabular-telemetry">
                {teacher.email ?? '—'}
              </bdi>
            </dd>
          </div>

          <div className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-3">
            <dt className="text-xs font-extrabold">{detailCopy.phoneLabel}</dt>
            <dd className="mt-1 font-mono text-xs font-bold">
              <bdi dir="ltr" className="tabular-telemetry">
                {teacher.phone ?? '—'}
              </bdi>
            </dd>
          </div>

          <div className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-3">
            <dt className="text-xs font-extrabold">
              {detailCopy.approvedAtLabel}
            </dt>
            <dd className="mt-1 font-mono text-xs font-bold">
              <bdi dir="ltr" className="tabular-telemetry">
                {approvedAt ?? '—'}
              </bdi>
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="admin-active-permissions-heading"
        className="space-y-3 border-t-2 border-[var(--color-border)] pt-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4
            id="admin-active-permissions-heading"
            className="flex items-center gap-2 text-base font-black"
          >
            <BookOpenCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {'// '}
              {detailCopy.activePermissionsHeading}
            </span>
          </h4>
          <Badge variant="flare">
            <bdi dir="ltr" className="tabular-telemetry">
              {permissions.length}
            </bdi>
          </Badge>
        </div>

        {permissions.length === 0 ? (
          <p className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4 font-body text-sm font-bold">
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
                  className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black">
                        {permission.subject.nameAr}
                      </span>
                      <Badge variant="flare">{permission.grade.nameAr}</Badge>
                    </div>
                    {grantedAt ? (
                      <p className="font-body text-xs font-bold">
                        {detailCopy.grantedAtLabel}:{' '}
                        <bdi
                          dir="ltr"
                          className="tabular-telemetry font-mono font-bold"
                        >
                          {grantedAt}
                        </bdi>
                      </p>
                    ) : null}
                  </div>

                  {isConfirming ? (
                    <div className="flare-surface flex flex-wrap items-center gap-2 border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] px-3 py-1.5">
                      <span className="text-xs font-extrabold">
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
        className="space-y-4 border-t-2 border-[var(--color-border)] pt-5"
      >
        <div className="space-y-1">
          <h4
            id="admin-grant-permission-heading"
            className="text-base font-black"
          >
            {'// '}
            {grantCopy.heading}
          </h4>
          <p className="font-body text-xs font-bold leading-relaxed">
            {grantCopy.hint}
          </p>
        </div>

        {catalogError ? (
          <div className="space-y-3 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-4 text-[var(--color-cyan-display)]">
            <p role="alert" className="font-body text-sm font-bold">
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
          <p className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4 font-body text-xs font-bold">
            {grantCopy.emptyCatalogHint}
          </p>
        ) : (
          <form
            onSubmit={(e) => void handleGrantSubmit(e)}
            className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`grant-grade-${teacher.id}`}
                  className="mb-1.5 block text-xs font-extrabold"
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
                  className="mb-1.5 block text-xs font-extrabold"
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
                  <p className="mt-1 font-body text-xs font-bold">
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
