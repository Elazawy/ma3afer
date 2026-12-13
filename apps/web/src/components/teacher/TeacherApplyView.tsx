'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MAX_NATIONAL_ID_SIZE_BYTES,
  NATIONAL_ID_ALLOWED_MIME_TYPES,
  TEACHER_APPLICATION_ERROR_CODES,
  TEACHER_APPLICATION_REQUIRED_FIELDS,
  getTeacherApplicationMissingFields,
  saveTeacherApplicationDraftInputSchema,
  type CurrentUser,
  type SaveTeacherApplicationDraftInput,
  type TeacherApplication,
  type TeacherApplicationRequiredField,
  type TeacherApplicationSelectionInput,
  type TeacherApplicationSelectionItem,
  type TeachingCatalogResponse,
} from '@ma3afer/shared';
import { ArrowLeft, Check, Save } from 'lucide-react';
import {
  resolveAuthenticatedHomeRoute,
  useWorkspaceSignOut,
} from '@/components/shell/useWorkspaceSignOut';
import { WorkspaceFrame } from '@/components/shell/WorkspaceFrame';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { fetchCurrentSession } from '@/lib/api/auth';
import {
  fetchMyTeacherApplication,
  fetchTeachingCatalog,
  getMyNationalIdDownloadUrl,
  removeTeacherApplicationNationalId,
  returnTeacherApplicationToDraft,
  saveTeacherApplicationDraft,
  submitTeacherApplication,
  uploadTeacherApplicationNationalId,
  type TeacherApplicationApiResult,
} from '@/lib/api/teacher-application';
import { cn } from '@/lib/utils';
import { NationalIdEvidenceSection } from './NationalIdEvidenceSection';
import { TeacherApplicationSubmittedSummary } from './TeacherApplicationSubmittedSummary';

interface TeacherApplyViewProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type GateState =
  | { kind: 'loading' }
  | { kind: 'redirect'; to: string }
  | { kind: 'error'; message: string }
  | {
      kind: 'ready';
      user: CurrentUser;
      application: TeacherApplication | null;
      catalog: TeachingCatalogResponse;
    };

const fieldInputClassName =
  'w-full border-2 border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2.5 font-body text-base font-bold text-[var(--color-ink)] placeholder:text-[var(--color-ink-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]';

function selectionKey(subjectId: string, gradeId: string): string {
  return `${gradeId}:${subjectId}`;
}

function parseYearsInput(raw: string): number | null | undefined {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function buildDraftFormValues(params: {
  phoneInput: string;
  yearsInput: string;
  sampleVideoInput: string;
  selections: TeacherApplicationSelectionInput[];
}): {
  parsed: ReturnType<typeof saveTeacherApplicationDraftInputSchema.safeParse>;
  invalidYearsFormat: boolean;
} {
  const parsedYears = parseYearsInput(params.yearsInput);
  if (parsedYears === undefined) {
    return {
      parsed: saveTeacherApplicationDraftInputSchema.safeParse({
        phone: params.phoneInput,
        yearsOfExperience: -1,
        sampleVideoUrl: params.sampleVideoInput,
        requestedSelections: params.selections,
      }),
      invalidYearsFormat: true,
    };
  }
  return {
    parsed: saveTeacherApplicationDraftInputSchema.safeParse({
      phone: params.phoneInput,
      yearsOfExperience: parsedYears,
      sampleVideoUrl: params.sampleVideoInput,
      requestedSelections: params.selections,
    }),
    invalidYearsFormat: false,
  };
}

export function TeacherApplyView({
  messages,
  apiBaseUrl,
}: TeacherApplyViewProps): React.JSX.Element {
  const router = useRouter();
  const { signingOut, handleSignOut } = useWorkspaceSignOut(apiBaseUrl);
  const [gateState, setGateState] = useState<GateState>({ kind: 'loading' });

  const [phoneInput, setPhoneInput] = useState('');
  const [yearsInput, setYearsInput] = useState('');
  const [sampleVideoInput, setSampleVideoInput] = useState('');
  const [selections, setSelections] = useState<
    TeacherApplicationSelectionInput[]
  >([]);

  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [returningToDraft, setReturningToDraft] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [deletingDoc, setDeletingDoc] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const copy = messages.teacherApply;
  const downloadUrl = useMemo(
    () => getMyNationalIdDownloadUrl(apiBaseUrl),
    [apiBaseUrl],
  );

  const hydrateDraftForm = useCallback((app: TeacherApplication | null) => {
    setPhoneInput(app?.phone ?? '');
    setYearsInput(
      app?.yearsOfExperience !== null && app?.yearsOfExperience !== undefined
        ? String(app.yearsOfExperience)
        : '',
    );
    setSampleVideoInput(app?.sampleVideoUrl ?? '');
    setSelections(
      app?.requestedSelections.map((item) => ({
        subjectId: item.subjectId,
        gradeId: item.gradeId,
      })) ?? [],
    );
  }, []);

  const resolveWorkspaceState = useCallback(async (): Promise<GateState> => {
    const session = await fetchCurrentSession({ baseUrl: apiBaseUrl });
    if (session.state === 'unauthenticated') {
      return { kind: 'redirect', to: '/' };
    }
    if (session.state === 'error') {
      return { kind: 'error', message: messages.workspace.sessionError };
    }
    if (
      session.user.role !== 'TEACHER' ||
      !session.user.onboardingCompleted ||
      session.user.teacherApplicationStatus === 'APPROVED'
    ) {
      return {
        kind: 'redirect',
        to: resolveAuthenticatedHomeRoute(session.user),
      };
    }

    const [appResult, catalogResult] = await Promise.all([
      fetchMyTeacherApplication({ baseUrl: apiBaseUrl }),
      fetchTeachingCatalog({ baseUrl: apiBaseUrl }),
    ]);

    if (!appResult.ok || !catalogResult.ok) {
      return { kind: 'error', message: copy.loadError };
    }

    if (appResult.data.application?.status === 'APPROVED') {
      return { kind: 'redirect', to: '/teacher' };
    }

    return {
      kind: 'ready',
      user: session.user,
      application: appResult.data.application,
      catalog: catalogResult.data,
    };
  }, [apiBaseUrl, copy.loadError, messages.workspace.sessionError]);

  const applyWorkspaceOutcome = useCallback(
    (next: GateState) => {
      if (next.kind === 'ready') {
        hydrateDraftForm(next.application);
      }
      setGateState(next);
    },
    [hydrateDraftForm],
  );

  useEffect(() => {
    let active = true;
    void resolveWorkspaceState().then((next) => {
      if (active) {
        applyWorkspaceOutcome(next);
      }
    });
    return () => {
      active = false;
    };
  }, [applyWorkspaceOutcome, resolveWorkspaceState]);

  useEffect(() => {
    if (gateState.kind === 'redirect') {
      router.replace(gateState.to);
    }
  }, [gateState, router]);

  const handleRetry = useCallback(() => {
    setGateState({ kind: 'loading' });
    void resolveWorkspaceState().then(applyWorkspaceOutcome);
  }, [applyWorkspaceOutcome, resolveWorkspaceState]);

  const patchApplicationWithoutResettingInputs = useCallback(
    (nextApp: TeacherApplication) => {
      setGateState((prev) =>
        prev.kind === 'ready' ? { ...prev, application: nextApp } : prev,
      );
    },
    [],
  );

  const replaceApplicationAndHydrateForm = useCallback(
    (nextApp: TeacherApplication) => {
      patchApplicationWithoutResettingInputs(nextApp);
      hydrateDraftForm(nextApp);
    },
    [hydrateDraftForm, patchApplicationWithoutResettingInputs],
  );

  const applyApiError = useCallback(
    <T,>(
      result: Extract<TeacherApplicationApiResult<T>, { ok: false }>,
      fallback: string,
    ) => {
      if (result.status === 401) {
        router.replace('/');
        return;
      }
      if (result.fieldErrors) {
        setFieldErrors(result.fieldErrors);
      }
      if (result.status === 0) {
        setActionError(copy.errors.networkError);
        return;
      }
      if (
        result.code === TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_EDITABLE
      ) {
        setActionError(result.message ?? copy.errors.notEditable);
        return;
      }
      setActionError(result.message ?? fallback);
    },
    [copy.errors.networkError, copy.errors.notEditable, router],
  );

  const activeApplication =
    gateState.kind === 'ready' ? gateState.application : null;

  const selectedKeys = useMemo(
    () =>
      new Set(
        selections.map((item) => selectionKey(item.subjectId, item.gradeId)),
      ),
    [selections],
  );

  const staleSelections = useMemo<TeacherApplicationSelectionItem[]>(() => {
    if (!activeApplication) {
      return [];
    }
    return activeApplication.requestedSelections.filter(
      (item) =>
        !item.isCatalogValid &&
        selectedKeys.has(selectionKey(item.subjectId, item.gradeId)),
    );
  }, [activeApplication, selectedKeys]);

  const draftValidation = useMemo(
    () =>
      buildDraftFormValues({
        phoneInput,
        yearsInput,
        sampleVideoInput,
        selections,
      }),
    [phoneInput, sampleVideoInput, selections, yearsInput],
  );

  const liveReadiness = useMemo(() => {
    const parsedDraft = draftValidation.parsed;
    const missing = getTeacherApplicationMissingFields({
      phone:
        parsedDraft.success && parsedDraft.data.phone !== undefined
          ? parsedDraft.data.phone
          : null,
      yearsOfExperience:
        parsedDraft.success && parsedDraft.data.yearsOfExperience !== undefined
          ? parsedDraft.data.yearsOfExperience
          : null,
      sampleVideoUrl:
        parsedDraft.success && parsedDraft.data.sampleVideoUrl !== undefined
          ? parsedDraft.data.sampleVideoUrl
          : null,
      hasNationalIdDocument: Boolean(activeApplication?.nationalIdDocument),
      requestedSelections: selections,
    });

    return {
      missingSet: new Set<TeacherApplicationRequiredField>(missing),
      completedCount:
        TEACHER_APPLICATION_REQUIRED_FIELDS.length - missing.length,
      totalCount: TEACHER_APPLICATION_REQUIRED_FIELDS.length,
    };
  }, [activeApplication?.nationalIdDocument, draftValidation, selections]);

  const validateAndBuildDraftPayload =
    useCallback((): SaveTeacherApplicationDraftInput | null => {
      const { parsed } = draftValidation;

      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? '_root');
          if (!(key in nextErrors)) {
            nextErrors[key] = issue.message;
          }
        }
        setFieldErrors(nextErrors);
        setActionError(
          parsed.error.issues[0]?.message ?? copy.errors.saveFailed,
        );
        return null;
      }

      return parsed.data;
    }, [copy.errors.saveFailed, draftValidation]);

  const toggleSelection = (subjectId: string, gradeId: string) => {
    setActionError(null);
    setActionNotice(null);
    setFieldErrors((prev) => ({ ...prev, requestedSelections: '' }));
    const key = selectionKey(subjectId, gradeId);
    setSelections((prev) =>
      prev.some((item) => selectionKey(item.subjectId, item.gradeId) === key)
        ? prev.filter(
            (item) => selectionKey(item.subjectId, item.gradeId) !== key,
          )
        : [...prev, { subjectId, gradeId }],
    );
  };

  const handleSaveDraft = async (): Promise<boolean> => {
    setActionError(null);
    setActionNotice(null);
    setFieldErrors({});

    const payload = validateAndBuildDraftPayload();
    if (!payload) {
      return false;
    }

    setSavingDraft(true);
    try {
      const result = await saveTeacherApplicationDraft(payload, {
        baseUrl: apiBaseUrl,
      });
      if (!result.ok) {
        applyApiError(result, copy.errors.saveFailed);
        return false;
      }
      replaceApplicationAndHydrateForm(result.data);
      setActionNotice(copy.notices.draftSaved);
      return true;
    } finally {
      setSavingDraft(false);
    }
  };

  const handleUploadNationalId = async (file: File) => {
    setActionError(null);
    setActionNotice(null);
    setFieldErrors((prev) => ({ ...prev, nationalIdDocument: '' }));

    if (
      !(NATIONAL_ID_ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)
    ) {
      setFieldErrors((prev) => ({
        ...prev,
        nationalIdDocument: copy.errors.unsupportedFileType,
      }));
      setActionError(copy.errors.unsupportedFileType);
      return;
    }

    if (file.size === 0 || file.size > MAX_NATIONAL_ID_SIZE_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        nationalIdDocument: copy.errors.fileTooLarge,
      }));
      setActionError(copy.errors.fileTooLarge);
      return;
    }

    setUploadingDoc(true);
    try {
      const result = await uploadTeacherApplicationNationalId(file, {
        baseUrl: apiBaseUrl,
      });
      if (!result.ok) {
        applyApiError(result, copy.errors.uploadFailed);
        return;
      }
      patchApplicationWithoutResettingInputs(result.data);
      setActionNotice(copy.notices.documentUploaded);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteNationalId = async () => {
    setActionError(null);
    setActionNotice(null);
    setFieldErrors((prev) => ({ ...prev, nationalIdDocument: '' }));
    setDeletingDoc(true);
    try {
      const result = await removeTeacherApplicationNationalId({
        baseUrl: apiBaseUrl,
      });
      if (!result.ok) {
        applyApiError(result, copy.errors.deleteDocumentFailed);
        return;
      }
      patchApplicationWithoutResettingInputs(result.data);
      setActionNotice(copy.notices.documentRemoved);
    } finally {
      setDeletingDoc(false);
    }
  };

  const handleSubmitApplication = async (
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    setActionError(null);
    setActionNotice(null);
    setFieldErrors({});

    const payload = validateAndBuildDraftPayload();
    if (!payload) {
      return;
    }

    const missing = getTeacherApplicationMissingFields({
      phone: payload.phone ?? null,
      yearsOfExperience: payload.yearsOfExperience ?? null,
      sampleVideoUrl: payload.sampleVideoUrl ?? null,
      hasNationalIdDocument: Boolean(activeApplication?.nationalIdDocument),
      requestedSelections: payload.requestedSelections ?? [],
    });

    if (missing.length > 0) {
      const nextFieldErrors: Record<string, string> = {};
      for (const field of missing) {
        nextFieldErrors[field] = copy.checklist.items[field];
      }
      setFieldErrors(nextFieldErrors);
      setActionError(copy.errors.incompleteBeforeSubmit);
      return;
    }

    if (staleSelections.length > 0) {
      setActionError(copy.errors.invalidCatalogSelection);
      return;
    }

    setSubmitting(true);
    try {
      const saveResult = await saveTeacherApplicationDraft(payload, {
        baseUrl: apiBaseUrl,
      });
      if (!saveResult.ok) {
        applyApiError(saveResult, copy.errors.saveFailed);
        return;
      }
      replaceApplicationAndHydrateForm(saveResult.data);

      const submitResult = await submitTeacherApplication({
        baseUrl: apiBaseUrl,
      });
      if (!submitResult.ok) {
        applyApiError(submitResult, copy.errors.submitFailed);
        return;
      }
      replaceApplicationAndHydrateForm(submitResult.data);
      setActionNotice(copy.notices.submittedSuccess);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnToDraft = async () => {
    setActionError(null);
    setActionNotice(null);
    setFieldErrors({});
    setReturningToDraft(true);
    try {
      const result = await returnTeacherApplicationToDraft({
        baseUrl: apiBaseUrl,
      });
      if (!result.ok) {
        applyApiError(result, copy.errors.returnToDraftFailed);
        return;
      }
      replaceApplicationAndHydrateForm(result.data);
      setActionNotice(copy.notices.returnedToDraft);
    } finally {
      setReturningToDraft(false);
    }
  };

  const currentStatus =
    gateState.kind === 'ready'
      ? (gateState.application?.status ?? 'DRAFT')
      : null;

  const isBusy =
    savingDraft ||
    submitting ||
    returningToDraft ||
    uploadingDoc ||
    deletingDoc;

  return (
    <WorkspaceFrame
      messages={messages}
      title={copy.pageTitle}
      subtitle={copy.pageSubtitle}
      badgeLabel={currentStatus ? copy.statuses[currentStatus] : undefined}
      badgeVariant={
        currentStatus === 'SUBMITTED'
          ? 'ink'
          : currentStatus === 'REJECTED'
            ? 'alert'
            : 'flare'
      }
      user={gateState.kind === 'ready' ? gateState.user : null}
      onSignOut={gateState.kind === 'ready' ? handleSignOut : undefined}
      signingOut={signingOut}
    >
      {gateState.kind === 'loading' || gateState.kind === 'redirect' ? (
        <div
          role="status"
          aria-busy="true"
          className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6 font-body text-base font-bold"
        >
          {copy.loadingMessage}
        </div>
      ) : null}

      {gateState.kind === 'error' ? (
        <div className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-6 text-[var(--color-cyan-display)]">
          <p role="alert" className="font-body text-base font-bold">
            {gateState.message}
          </p>
          <Button variant="inverted" onClick={handleRetry}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {gateState.kind === 'ready' ? (
        <div className="space-y-6">
          <p className="border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] px-4 py-3 font-body text-sm font-bold text-[var(--color-on-flare)]">
            {copy.exemptNote}
          </p>

          {actionNotice ? (
            <div
              role="status"
              className="border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] px-4 py-3 font-body text-sm font-bold text-[var(--color-on-flare)]"
            >
              {actionNotice}
            </div>
          ) : null}

          {actionError ? (
            <div
              role="alert"
              className="border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-4 py-3 font-body text-sm font-bold text-[var(--color-cyan-display)]"
            >
              {actionError}
            </div>
          ) : null}

          {gateState.application && gateState.application.status !== 'DRAFT' ? (
            <TeacherApplicationSubmittedSummary
              messages={messages}
              application={gateState.application}
              downloadUrl={downloadUrl}
              onReturnToDraft={() => void handleReturnToDraft()}
              returningToDraft={returningToDraft}
            />
          ) : (
            <>
              {gateState.application?.rejectionReason ? (
                <div className="space-y-1.5 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-4 text-[var(--color-cyan-display)]">
                  <p className="text-xs font-black">
                    {copy.form.rejectionFeedbackTitle}
                  </p>
                  <p className="font-body text-sm font-bold leading-relaxed">
                    {gateState.application.rejectionReason}
                  </p>
                </div>
              ) : null}

              <section
                aria-labelledby="teacher-checklist-heading"
                className="space-y-3 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--color-border)] pb-3">
                  <h2
                    id="teacher-checklist-heading"
                    className="text-lg font-black"
                  >
                    {'// '}
                    {copy.checklist.heading}
                  </h2>
                  <Badge variant="flare">
                    <bdi dir="ltr" className="tabular-telemetry">
                      {liveReadiness.completedCount} /{' '}
                      {liveReadiness.totalCount}
                    </bdi>{' '}
                    {copy.checklist.readyCountLabel}
                  </Badge>
                </div>

                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {TEACHER_APPLICATION_REQUIRED_FIELDS.map((field) => {
                    const isComplete = !liveReadiness.missingSet.has(field);
                    return (
                      <li
                        key={field}
                        className="flex items-center justify-between gap-2 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] px-3 py-2 text-xs font-extrabold"
                      >
                        <span>{copy.checklist.items[field]}</span>
                        <Badge variant={isComplete ? 'flare' : 'default'}>
                          {isComplete
                            ? copy.checklist.completeLabel
                            : copy.checklist.pendingLabel}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <form
                onSubmit={(e) => void handleSubmitApplication(e)}
                noValidate
                className="space-y-8 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6"
              >
                <div className="space-y-5">
                  <div className="border-b-2 border-[var(--color-border)] pb-3">
                    <h2 className="text-xl font-black">
                      {'// '}
                      {copy.form.contactHeading}
                    </h2>
                    <p className="mt-1 font-body text-sm font-bold">
                      {copy.form.contactSubtitle}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="teacher-phone"
                        className="mb-1.5 block text-sm font-extrabold"
                      >
                        {copy.form.phoneLabel}
                      </label>
                      <input
                        id="teacher-phone"
                        name="phone"
                        type="tel"
                        dir="ltr"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder={copy.form.phonePlaceholder}
                        className={cn(
                          fieldInputClassName,
                          'tabular-telemetry text-start',
                        )}
                      />
                      <p className="mt-1 font-body text-xs font-bold">
                        {copy.form.phoneHint}
                      </p>
                      {fieldErrors.phone ? (
                        <p className="mt-1.5 border border-[var(--color-border)] bg-[var(--color-flare-slab)] px-2.5 py-1 text-xs font-bold text-[var(--color-cyan-display)]">
                          {fieldErrors.phone}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label
                        htmlFor="teacher-experience"
                        className="mb-1.5 block text-sm font-extrabold"
                      >
                        {copy.form.yearsOfExperienceLabel}
                      </label>
                      <input
                        id="teacher-experience"
                        name="yearsOfExperience"
                        type="number"
                        min={0}
                        max={60}
                        dir="ltr"
                        value={yearsInput}
                        onChange={(e) => setYearsInput(e.target.value)}
                        placeholder={copy.form.yearsOfExperiencePlaceholder}
                        className={cn(
                          fieldInputClassName,
                          'tabular-telemetry text-start',
                        )}
                      />
                      {fieldErrors.yearsOfExperience ? (
                        <p className="mt-1.5 border border-[var(--color-border)] bg-[var(--color-flare-slab)] px-2.5 py-1 text-xs font-bold text-[var(--color-cyan-display)]">
                          {fieldErrors.yearsOfExperience}
                        </p>
                      ) : null}
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="teacher-sample-video"
                        className="mb-1.5 block text-sm font-extrabold"
                      >
                        {copy.form.sampleVideoUrlLabel}
                      </label>
                      <input
                        id="teacher-sample-video"
                        name="sampleVideoUrl"
                        type="url"
                        dir="ltr"
                        value={sampleVideoInput}
                        onChange={(e) => setSampleVideoInput(e.target.value)}
                        placeholder={copy.form.sampleVideoUrlPlaceholder}
                        className={cn(
                          fieldInputClassName,
                          'tabular-telemetry text-start',
                        )}
                      />
                      <p className="mt-1 font-body text-xs font-bold">
                        {copy.form.sampleVideoUrlHint}
                      </p>
                      {fieldErrors.sampleVideoUrl ? (
                        <p className="mt-1.5 border border-[var(--color-border)] bg-[var(--color-flare-slab)] px-2.5 py-1 text-xs font-bold text-[var(--color-cyan-display)]">
                          {fieldErrors.sampleVideoUrl}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--color-border)] pb-3">
                    <div>
                      <h2 className="text-xl font-black">
                        {'// '}
                        {copy.form.selectionsHeading}
                      </h2>
                      <p className="mt-1 font-body text-sm font-bold">
                        {copy.form.selectionsSubtitle}
                      </p>
                    </div>
                    <Badge variant="ink">
                      {copy.form.selectedCountLabel}:{' '}
                      <bdi dir="ltr" className="tabular-telemetry">
                        {selections.length}
                      </bdi>
                    </Badge>
                  </div>

                  {staleSelections.length > 0 ? (
                    <div className="space-y-3 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-4 text-[var(--color-cyan-display)]">
                      <p className="text-sm font-black">
                        {copy.form.staleSelectionsTitle}
                      </p>
                      <p className="font-body text-xs font-bold">
                        {copy.form.staleSelectionsBody}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {staleSelections.map((stale) => (
                          <Button
                            key={selectionKey(stale.subjectId, stale.gradeId)}
                            type="button"
                            variant="inverted"
                            size="sm"
                            onClick={() =>
                              toggleSelection(stale.subjectId, stale.gradeId)
                            }
                          >
                            <span>
                              {stale.subject.nameAr} — {stale.grade.nameAr} (
                              {copy.form.removeStaleSelectionCta})
                            </span>
                          </Button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {gateState.catalog.grades.every(
                    (g) => g.subjects.length === 0,
                  ) ? (
                    <p className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4 font-body text-sm font-bold">
                      {copy.form.selectionsEmptyCatalog}
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {gateState.catalog.grades.map((grade) => (
                        <div
                          key={grade.id}
                          data-testid={`teaching-grade-${grade.id}`}
                          className="space-y-3 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4"
                        >
                          <h3 className="text-base font-black">
                            {grade.nameAr}
                          </h3>
                          {grade.subjects.length === 0 ? (
                            <p className="font-body text-xs font-bold">
                              {copy.form.noSubjectsForGrade}
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {grade.subjects.map((subject) => {
                                const isSelected = selectedKeys.has(
                                  selectionKey(subject.id, grade.id),
                                );
                                return (
                                  <button
                                    key={selectionKey(subject.id, grade.id)}
                                    type="button"
                                    aria-pressed={isSelected}
                                    onClick={() =>
                                      toggleSelection(subject.id, grade.id)
                                    }
                                    className={cn(
                                      'inline-flex min-h-[40px] items-center gap-2 border-2 border-[var(--color-border)] px-3 py-1.5 text-sm font-extrabold transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]',
                                      isSelected
                                        ? 'bg-[var(--color-flare-action)] text-[var(--color-on-flare)]'
                                        : 'bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-flare-action)] hover:text-[var(--color-on-flare)]',
                                    )}
                                  >
                                    {isSelected ? (
                                      <Check
                                        className="h-4 w-4 shrink-0"
                                        aria-hidden="true"
                                      />
                                    ) : null}
                                    <span>{subject.nameAr}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {fieldErrors.requestedSelections ? (
                    <p className="border border-[var(--color-border)] bg-[var(--color-flare-slab)] px-2.5 py-1 text-xs font-bold text-[var(--color-cyan-display)]">
                      {fieldErrors.requestedSelections}
                    </p>
                  ) : null}
                </div>

                <NationalIdEvidenceSection
                  copy={copy.form}
                  document={activeApplication?.nationalIdDocument ?? null}
                  downloadUrl={downloadUrl}
                  uploading={uploadingDoc}
                  deleting={deletingDoc}
                  disabled={isBusy}
                  fieldError={fieldErrors.nationalIdDocument}
                  onSelectFile={(file) => void handleUploadNationalId(file)}
                  onConfirmDelete={() => void handleDeleteNationalId()}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[var(--color-border)] pt-5">
                  <Link
                    href="/"
                    className={cn(
                      buttonVariants({ variant: 'outline', size: 'default' }),
                    )}
                  >
                    {copy.backHomeCta}
                  </Link>

                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      disabled={isBusy}
                      onClick={() => void handleSaveDraft()}
                    >
                      <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {savingDraft
                          ? copy.form.savingDraftLabel
                          : copy.form.saveDraftCta}
                      </span>
                    </Button>

                    <Button type="submit" size="lg" disabled={isBusy}>
                      <span>
                        {submitting
                          ? copy.form.submittingLabel
                          : copy.form.submitCta}
                      </span>
                      <ArrowLeft
                        className="h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>
              </form>
            </>
          )}
        </div>
      ) : null}
    </WorkspaceFrame>
  );
}
