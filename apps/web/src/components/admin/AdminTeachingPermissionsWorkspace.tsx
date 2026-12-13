'use client';

import { useCallback, useEffect, useState } from 'react';
import type {
  AdminApprovedTeacherSummary,
  TeachingCatalogResponse,
  TeachingPermissionItem,
} from '@ma3afer/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import {
  fetchAdminApprovedTeachers,
  fetchAdminTeacherPermissions,
  grantAdminTeacherPermission,
  revokeAdminTeacherPermission,
} from '@/lib/api/admin-teaching-permissions';
import { fetchTeachingCatalog } from '@/lib/api/teacher-application';
import { cn } from '@/lib/utils';
import { AdminTeacherPermissionsPanel } from './AdminTeacherPermissionsPanel';

interface AdminTeachingPermissionsWorkspaceProps {
  messages: AppMessages;
  apiBaseUrl?: string;
  initialTeacherId?: string | null;
}

type TeachersState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; teachers: AdminApprovedTeacherSummary[] };

type DetailState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | {
      kind: 'ready';
      teacher: AdminApprovedTeacherSummary;
      permissions: TeachingPermissionItem[];
    };

export function AdminTeachingPermissionsWorkspace({
  messages,
  apiBaseUrl,
  initialTeacherId = null,
}: AdminTeachingPermissionsWorkspaceProps): React.JSX.Element {
  const copy = messages.adminTeachingPermissions;

  const [teachersState, setTeachersState] = useState<TeachersState>({
    kind: 'loading',
  });
  const [catalog, setCatalog] = useState<TeachingCatalogResponse | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(
    initialTeacherId,
  );
  const [detailState, setDetailState] = useState<DetailState>(() =>
    initialTeacherId ? { kind: 'loading' } : { kind: 'idle' },
  );
  const [busyAction, setBusyAction] = useState<'grant' | 'revoke' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const clearFeedback = useCallback(() => {
    setActionError(null);
    setNotice(null);
  }, []);

  const loadTeacherDetail = useCallback(
    async (teacherId: string) => {
      setSelectedTeacherId(teacherId);
      setDetailState({ kind: 'loading' });
      clearFeedback();

      const result = await fetchAdminTeacherPermissions(teacherId, {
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

      setDetailState({
        kind: 'ready',
        teacher: result.data.teacher,
        permissions: result.data.permissions,
      });
    },
    [apiBaseUrl, clearFeedback, copy.detailLoadError, copy.errors.networkError],
  );

  const loadCatalogOnly = useCallback(async () => {
    setCatalogError(null);
    const catalogRes = await fetchTeachingCatalog({ baseUrl: apiBaseUrl });
    if (!catalogRes.ok) {
      setCatalog(null);
      setCatalogError(
        catalogRes.status === 0
          ? copy.errors.networkError
          : copy.catalogLoadError,
      );
      return;
    }
    setCatalog(catalogRes.data);
  }, [apiBaseUrl, copy.catalogLoadError, copy.errors.networkError]);

  const fetchInitialSnapshot = useCallback(async () => {
    const [teachersRes, catalogRes, initialDetailRes] = await Promise.all([
      fetchAdminApprovedTeachers({ baseUrl: apiBaseUrl }),
      fetchTeachingCatalog({ baseUrl: apiBaseUrl }),
      initialTeacherId
        ? fetchAdminTeacherPermissions(initialTeacherId, {
            baseUrl: apiBaseUrl,
          })
        : Promise.resolve(null),
    ]);

    const nextCatalogError = catalogRes.ok
      ? null
      : catalogRes.status === 0
        ? copy.errors.networkError
        : copy.catalogLoadError;

    const nextTeachersState: TeachersState = teachersRes.ok
      ? {
          kind: 'ready',
          teachers: teachersRes.data.teachers,
        }
      : {
          kind: 'error',
          message:
            teachersRes.status === 0
              ? copy.errors.networkError
              : (teachersRes.message ?? copy.loadError),
        };

    const hasInitialTeacher =
      Boolean(initialTeacherId) &&
      teachersRes.ok &&
      teachersRes.data.teachers.some((t) => t.id === initialTeacherId);

    let nextSelectedTeacherId: string | null = null;
    let nextDetailState: DetailState = { kind: 'idle' };

    if (hasInitialTeacher && initialDetailRes) {
      nextSelectedTeacherId = initialTeacherId;
      nextDetailState = initialDetailRes.ok
        ? {
            kind: 'ready',
            teacher: initialDetailRes.data.teacher,
            permissions: initialDetailRes.data.permissions,
          }
        : {
            kind: 'error',
            message:
              initialDetailRes.status === 0
                ? copy.errors.networkError
                : (initialDetailRes.message ?? copy.detailLoadError),
          };
    }

    return {
      catalog: catalogRes.ok ? catalogRes.data : null,
      catalogError: nextCatalogError,
      teachersState: nextTeachersState,
      selectedTeacherId: nextSelectedTeacherId,
      detailState: nextDetailState,
    };
  }, [
    apiBaseUrl,
    copy.catalogLoadError,
    copy.detailLoadError,
    copy.errors.networkError,
    copy.loadError,
    initialTeacherId,
  ]);

  useEffect(() => {
    let active = true;
    void fetchInitialSnapshot().then((snapshot) => {
      if (!active) {
        return;
      }
      setCatalog(snapshot.catalog);
      setCatalogError(snapshot.catalogError);
      setTeachersState(snapshot.teachersState);
      setSelectedTeacherId(snapshot.selectedTeacherId);
      setDetailState(snapshot.detailState);
    });
    return () => {
      active = false;
    };
  }, [fetchInitialSnapshot]);

  const syncTeacherCount = useCallback(
    (teacherId: string, nextCount: number) => {
      setTeachersState((prev) => {
        if (prev.kind !== 'ready') {
          return prev;
        }
        return {
          kind: 'ready',
          teachers: prev.teachers.map((item) =>
            item.id === teacherId
              ? { ...item, permissionsCount: nextCount }
              : item,
          ),
        };
      });
    },
    [],
  );

  const handleGrant = async (
    teacherId: string,
    subjectId: string,
    gradeId: string,
  ): Promise<boolean> => {
    clearFeedback();
    setBusyAction('grant');
    try {
      const result = await grantAdminTeacherPermission(
        teacherId,
        { subjectId, gradeId },
        { baseUrl: apiBaseUrl },
      );
      if (!result.ok) {
        setActionError(
          result.status === 0
            ? copy.errors.networkError
            : (result.message ?? copy.errors.actionFailed),
        );
        return false;
      }

      const nextPermissions = result.data.permissions;
      setDetailState((prev) =>
        prev.kind === 'ready' && prev.teacher.id === teacherId
          ? {
              kind: 'ready',
              teacher: {
                ...prev.teacher,
                permissionsCount: nextPermissions.length,
              },
              permissions: nextPermissions,
            }
          : prev,
      );
      syncTeacherCount(teacherId, nextPermissions.length);
      setNotice(copy.notices.grantedSuccess);
      return true;
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevoke = async (
    teacherId: string,
    permissionId: string,
  ): Promise<void> => {
    clearFeedback();
    setBusyAction('revoke');
    try {
      const result = await revokeAdminTeacherPermission(
        teacherId,
        permissionId,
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

      const nextPermissions = result.data.permissions;
      setDetailState((prev) =>
        prev.kind === 'ready' && prev.teacher.id === teacherId
          ? {
              kind: 'ready',
              teacher: {
                ...prev.teacher,
                permissionsCount: nextPermissions.length,
              },
              permissions: nextPermissions,
            }
          : prev,
      );
      syncTeacherCount(teacherId, nextPermissions.length);
      setNotice(copy.notices.revokedSuccess);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section
      aria-labelledby="admin-teaching-permissions-title"
      className="space-y-6 border-2 border-[var(--color-ink)] bg-[var(--color-canvas)] p-6"
    >
      <div className="space-y-2 border-b-2 border-[var(--color-ink)] pb-4">
        <h2
          id="admin-teaching-permissions-title"
          className="text-xl font-black"
        >
          {'// '}
          {copy.sectionTitle}
        </h2>
        <p className="max-w-[65ch] font-body text-sm font-bold leading-relaxed">
          {copy.sectionSubtitle}
        </p>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="border-2 border-[var(--color-ink)] bg-[var(--color-flare-slab)] px-4 py-3 font-body text-sm font-bold text-[var(--color-cyan-display)]"
        >
          {actionError}
        </div>
      ) : null}

      {notice ? (
        <p
          role="status"
          className="border-2 border-[var(--color-ink)] bg-[var(--color-flare-action)] px-4 py-3 font-body text-sm font-bold text-[var(--color-ink)]"
        >
          {notice}
        </p>
      ) : null}

      {teachersState.kind === 'loading' ? (
        <div
          role="status"
          aria-busy="true"
          className="border-2 border-[var(--color-ink)] bg-[var(--color-canvas-deep)] p-5 font-body text-sm font-bold"
        >
          {copy.loadingMessage}
        </div>
      ) : null}

      {teachersState.kind === 'error' ? (
        <div className="space-y-4 border-2 border-[var(--color-ink)] bg-[var(--color-flare-slab)] p-5 text-[var(--color-cyan-display)]">
          <p role="alert" className="font-body text-sm font-bold">
            {teachersState.message}
          </p>
          <Button
            variant="inverted"
            onClick={() => {
              setTeachersState({ kind: 'loading' });
              void fetchInitialSnapshot().then((snapshot) => {
                setCatalog(snapshot.catalog);
                setCatalogError(snapshot.catalogError);
                setTeachersState(snapshot.teachersState);
                setSelectedTeacherId(snapshot.selectedTeacherId);
                setDetailState(snapshot.detailState);
              });
            }}
          >
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {teachersState.kind === 'ready' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {teachersState.teachers.length === 0 ? (
              <p className="border-2 border-[var(--color-ink)] bg-[var(--color-canvas-deep)] p-5 font-body text-sm font-bold">
                {copy.emptyTeachersMessage}
              </p>
            ) : (
              teachersState.teachers.map((teacher) => {
                const isActive = selectedTeacherId === teacher.id;
                const approvedAt = teacher.approvedAt
                  ? formatLocalizedTimestamp(teacher.approvedAt)
                  : null;

                return (
                  <article
                    key={teacher.id}
                    className={cn(
                      'space-y-3 border-2 border-[var(--color-ink)] p-4',
                      isActive
                        ? 'bg-[var(--color-flare-action)] text-[var(--color-ink)]'
                        : 'bg-[var(--color-canvas-deep)] text-[var(--color-ink)]',
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <h3 className="text-base font-black">
                          {teacher.displayName ??
                            copy.teacherList.unnamedTeacher}
                        </h3>
                        {teacher.email ? (
                          <p className="font-mono text-xs font-bold">
                            <bdi dir="ltr" className="tabular-telemetry">
                              {teacher.email}
                            </bdi>
                          </p>
                        ) : null}
                      </div>
                      <Badge variant={isActive ? 'ink' : 'flare'}>
                        {copy.teacherList.permissionsCountLabel}:{' '}
                        <bdi dir="ltr" className="tabular-telemetry">
                          {teacher.permissionsCount}
                        </bdi>
                      </Badge>
                    </div>

                    {approvedAt ? (
                      <p className="font-body text-xs font-bold">
                        {copy.teacherList.approvedAtLabel}:{' '}
                        <bdi
                          dir="ltr"
                          className="tabular-telemetry font-mono font-bold"
                        >
                          {approvedAt}
                        </bdi>
                      </p>
                    ) : null}

                    <Button
                      type="button"
                      variant={isActive ? 'inverted' : 'outline'}
                      size="sm"
                      onClick={() => void loadTeacherDetail(teacher.id)}
                      className="w-full"
                    >
                      {copy.teacherList.manageCta}
                    </Button>
                  </article>
                );
              })
            )}
          </div>

          <div className="lg:col-span-7">
            {detailState.kind === 'idle' ? (
              <div className="border-2 border-[var(--color-ink)] bg-[var(--color-canvas-deep)] p-6 font-body text-sm font-bold">
                {copy.selectTeacherPrompt}
              </div>
            ) : null}

            {detailState.kind === 'loading' ? (
              <div
                role="status"
                aria-busy="true"
                className="border-2 border-[var(--color-ink)] bg-[var(--color-canvas-deep)] p-6 font-body text-sm font-bold"
              >
                {copy.loadingMessage}
              </div>
            ) : null}

            {detailState.kind === 'error' ? (
              <div className="space-y-4 border-2 border-[var(--color-ink)] bg-[var(--color-flare-slab)] p-5 text-[var(--color-cyan-display)]">
                <p role="alert" className="font-body text-sm font-bold">
                  {detailState.message}
                </p>
                {selectedTeacherId ? (
                  <Button
                    type="button"
                    variant="inverted"
                    onClick={() => void loadTeacherDetail(selectedTeacherId)}
                  >
                    {messages.workspace.retryCta}
                  </Button>
                ) : null}
              </div>
            ) : null}

            {detailState.kind === 'ready' ? (
              <AdminTeacherPermissionsPanel
                key={detailState.teacher.id}
                messages={messages}
                teacher={detailState.teacher}
                permissions={detailState.permissions}
                catalog={catalog}
                catalogError={catalogError}
                onRetryCatalog={() => void loadCatalogOnly()}
                busyAction={busyAction}
                onValidationError={(message) => {
                  setNotice(null);
                  setActionError(message);
                }}
                onClearFeedback={clearFeedback}
                onGrant={(subjectId, gradeId) =>
                  handleGrant(detailState.teacher.id, subjectId, gradeId)
                }
                onRevoke={(permissionId) =>
                  handleRevoke(detailState.teacher.id, permissionId)
                }
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
