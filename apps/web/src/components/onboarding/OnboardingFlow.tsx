'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  EGYPTIAN_GOVERNORATES,
  studentOnboardingInputSchema,
  type AcademicCatalogResponse,
  type CurrentUser,
  type EgyptianGovernorate,
} from '@ma3afer/shared';
import { GraduationCap, BookOpenCheck, ArrowLeft } from 'lucide-react';
import {
  resolveAuthenticatedHomeRoute,
  useWorkspaceSignOut,
} from '@/components/shell/useWorkspaceSignOut';
import { WorkspaceFrame } from '@/components/shell/WorkspaceFrame';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { fetchCurrentSession } from '@/lib/api/auth';
import {
  fetchAcademicCatalog,
  selectTeacherPath,
  submitStudentOnboarding,
} from '@/lib/api/onboarding';
import { cn } from '@/lib/utils';

interface OnboardingFlowProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type GateState =
  | { kind: 'loading' }
  | { kind: 'redirect'; to: string }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; user: CurrentUser; catalog: AcademicCatalogResponse };

type SelectedPath = 'STUDENT' | 'TEACHER';

const fieldInputClassName =
  'w-full border-2 border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2.5 font-body text-base font-bold text-[var(--color-ink)] placeholder:text-[var(--color-ink-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]';

export function OnboardingFlow({
  messages,
  apiBaseUrl,
}: OnboardingFlowProps): React.JSX.Element {
  const router = useRouter();
  const { signingOut, handleSignOut } = useWorkspaceSignOut(apiBaseUrl);
  const [gateState, setGateState] = useState<GateState>({ kind: 'loading' });
  const [selectedPath, setSelectedPath] = useState<SelectedPath>('STUDENT');

  const [fullNameAr, setFullNameAr] = useState('');
  const [phone, setPhone] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [gradeId, setGradeId] = useState('');
  const [trackId, setTrackId] = useState('');
  const [governorate, setGovernorate] = useState<EgyptianGovernorate | ''>('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const resolveGateState = useCallback(async (): Promise<GateState> => {
    const session = await fetchCurrentSession({ baseUrl: apiBaseUrl });

    if (session.state === 'unauthenticated') {
      return { kind: 'redirect', to: '/' };
    }

    if (session.state === 'error') {
      return {
        kind: 'error',
        message: messages.workspace.sessionError,
      };
    }

    if (session.user.role === 'ADMIN' || session.user.onboardingCompleted) {
      return {
        kind: 'redirect',
        to: resolveAuthenticatedHomeRoute(session.user),
      };
    }

    try {
      const catalog = await fetchAcademicCatalog({ baseUrl: apiBaseUrl });
      return {
        kind: 'ready',
        user: session.user,
        catalog,
      };
    } catch {
      return {
        kind: 'error',
        message: messages.onboarding.errors.loadCatalogFailed,
      };
    }
  }, [
    apiBaseUrl,
    messages.onboarding.errors.loadCatalogFailed,
    messages.workspace.sessionError,
  ]);

  useEffect(() => {
    let active = true;
    void resolveGateState().then((next) => {
      if (active) {
        setGateState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [resolveGateState]);

  useEffect(() => {
    if (gateState.kind === 'redirect') {
      router.replace(gateState.to);
    }
  }, [gateState, router]);

  const handleRetryGate = useCallback(() => {
    setGateState({ kind: 'loading' });
    void resolveGateState().then(setGateState);
  }, [resolveGateState]);

  const selectedGrade = useMemo(() => {
    if (gateState.kind !== 'ready' || !gradeId) {
      return undefined;
    }
    return gateState.catalog.grades.find((g) => g.id === gradeId);
  }, [gateState, gradeId]);

  const generalTracks = useMemo(
    () =>
      selectedGrade?.tracks.filter((t) => t.system === 'GENERAL_SECONDARY') ??
      [],
    [selectedGrade],
  );

  const baccalaureateTracks = useMemo(
    () =>
      selectedGrade?.tracks.filter((t) => t.system === 'BACCALAUREATE') ?? [],
    [selectedGrade],
  );

  const hasTracksForSelectedGrade = (selectedGrade?.tracks.length ?? 0) > 0;

  const handleGradeChange = (nextGradeId: string) => {
    setGradeId(nextGradeId);
    setTrackId('');
    setFieldErrors((prev) => ({ ...prev, gradeId: '', trackId: '' }));
  };

  const handleStudentSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const parsed = studentOnboardingInputSchema.safeParse({
      fullNameAr,
      phone,
      parentPhone,
      gradeId,
      trackId,
      governorate,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '_root');
        if (!(key in nextErrors)) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      setSubmitError(
        parsed.error.issues[0]?.message ??
          messages.onboarding.errors.submitFailed,
      );
      return;
    }

    const validPairing =
      selectedGrade?.tracks.some((t) => t.id === parsed.data.trackId) ?? false;
    if (!validPairing) {
      const pairingMessage =
        messages.onboarding.studentForm.invalidTrackSelectionError;
      setFieldErrors({ trackId: pairingMessage });
      setSubmitError(pairingMessage);
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitStudentOnboarding(parsed.data, {
        baseUrl: apiBaseUrl,
      });

      if (result.ok) {
        router.replace('/student');
        return;
      }

      if (result.status === 401) {
        router.replace('/');
        return;
      }

      if (result.status === 409) {
        router.replace('/student');
        return;
      }

      if (
        result.status === 400 &&
        'fieldErrors' in result &&
        result.fieldErrors
      ) {
        setFieldErrors(result.fieldErrors);
      }

      setSubmitError(
        ('message' in result ? result.message : undefined) ??
          messages.onboarding.errors.submitFailed,
      );
    } catch {
      setSubmitError(messages.onboarding.errors.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTeacherConfirm = async () => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const result = await selectTeacherPath({ baseUrl: apiBaseUrl });
      if (result.ok) {
        router.replace(result.data.nextRoute);
        return;
      }
      if (result.status === 401) {
        router.replace('/');
        return;
      }
      if (result.status === 409) {
        router.replace('/teacher/apply');
        return;
      }
      setSubmitError(
        ('message' in result ? result.message : undefined) ??
          messages.onboarding.errors.submitFailed,
      );
    } catch {
      setSubmitError(messages.onboarding.errors.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  const copy = messages.onboarding;

  return (
    <WorkspaceFrame
      messages={messages}
      title={copy.pageTitle}
      subtitle={copy.pageSubtitle}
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
          {messages.workspace.loadingSession}
        </div>
      ) : null}

      {gateState.kind === 'error' ? (
        <div className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-6 text-[var(--color-cyan-display)]">
          <p role="alert" className="font-body text-base font-bold">
            {gateState.message}
          </p>
          <Button variant="inverted" onClick={handleRetryGate}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {gateState.kind === 'ready' ? (
        <div className="space-y-8">
          <section aria-labelledby="role-choice-heading">
            <h2 id="role-choice-heading" className="text-xl font-black">
              {'// '}
              {copy.rolePromptTitle}
            </h2>
            <p className="mt-1 font-body text-sm font-bold">
              {copy.rolePromptSubtitle}
            </p>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={selectedPath === 'STUDENT'}
                onClick={() => {
                  setSelectedPath('STUDENT');
                  setSubmitError(null);
                }}
                className={cn(
                  'border-2 border-[var(--color-border)] p-5 text-start transition-colors',
                  selectedPath === 'STUDENT'
                    ? 'flare-surface bg-[var(--color-flare-action)]'
                    : 'bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-canvas-deep)]',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={selectedPath === 'STUDENT' ? 'ink' : 'flare'}>
                    {copy.studentPathBadge}
                  </Badge>
                  <GraduationCap
                    className="h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-3 text-lg font-black">
                  {copy.studentPathTitle}
                </p>
                <p className="mt-1 font-body text-sm font-bold leading-relaxed">
                  {copy.studentPathSummary}
                </p>
              </button>

              <button
                type="button"
                aria-pressed={selectedPath === 'TEACHER'}
                onClick={() => {
                  setSelectedPath('TEACHER');
                  setSubmitError(null);
                }}
                className={cn(
                  'border-2 border-[var(--color-border)] p-5 text-start transition-colors',
                  selectedPath === 'TEACHER'
                    ? 'flare-surface bg-[var(--color-flare-action)]'
                    : 'bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-canvas-deep)]',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={selectedPath === 'TEACHER' ? 'ink' : 'flare'}>
                    {copy.teacherPathBadge}
                  </Badge>
                  <BookOpenCheck
                    className="h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-3 text-lg font-black">
                  {copy.teacherPathTitle}
                </p>
                <p className="mt-1 font-body text-sm font-bold leading-relaxed">
                  {copy.teacherPathSummary}
                </p>
              </button>
            </div>
          </section>

          {submitError ? (
            <div
              role="alert"
              className="border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-4 py-3 font-body text-sm font-bold text-[var(--color-cyan-display)]"
            >
              {submitError}
            </div>
          ) : null}

          {selectedPath === 'STUDENT' ? (
            <form
              onSubmit={(e) => void handleStudentSubmit(e)}
              noValidate
              className="space-y-6 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6"
            >
              <div className="border-b-2 border-[var(--color-border)] pb-4">
                <h2 className="text-xl font-black">
                  {'// '}
                  {copy.studentForm.title}
                </h2>
                <p className="mt-1 font-body text-sm font-bold">
                  {copy.studentForm.subtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="student-full-name"
                    className="mb-1.5 block text-sm font-extrabold"
                  >
                    {copy.studentForm.fullNameLabel}
                  </label>
                  <input
                    id="student-full-name"
                    name="fullNameAr"
                    type="text"
                    value={fullNameAr}
                    onChange={(e) => setFullNameAr(e.target.value)}
                    placeholder={copy.studentForm.fullNamePlaceholder}
                    className={fieldInputClassName}
                    required
                  />
                  {fieldErrors.fullNameAr ? (
                    <p className="mt-1.5 border border-[var(--color-border)] bg-[var(--color-flare-slab)] px-2.5 py-1 text-xs font-bold text-[var(--color-cyan-display)]">
                      {fieldErrors.fullNameAr}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="student-phone"
                    className="mb-1.5 block text-sm font-extrabold"
                  >
                    {copy.studentForm.phoneLabel}
                  </label>
                  <input
                    id="student-phone"
                    name="phone"
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={copy.studentForm.phonePlaceholder}
                    className={cn(
                      fieldInputClassName,
                      'tabular-telemetry text-start',
                    )}
                    required
                  />
                  <p className="mt-1 font-body text-xs font-bold">
                    {copy.studentForm.phoneHint}
                  </p>
                  {fieldErrors.phone ? (
                    <p className="mt-1.5 border border-[var(--color-border)] bg-[var(--color-flare-slab)] px-2.5 py-1 text-xs font-bold text-[var(--color-cyan-display)]">
                      {fieldErrors.phone}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="student-parent-phone"
                    className="mb-1.5 block text-sm font-extrabold"
                  >
                    {copy.studentForm.parentPhoneLabel}
                  </label>
                  <input
                    id="student-parent-phone"
                    name="parentPhone"
                    type="tel"
                    dir="ltr"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    placeholder={copy.studentForm.parentPhonePlaceholder}
                    className={cn(
                      fieldInputClassName,
                      'tabular-telemetry text-start',
                    )}
                    required
                  />
                  {fieldErrors.parentPhone ? (
                    <p className="mt-1.5 border border-[var(--color-border)] bg-[var(--color-flare-slab)] px-2.5 py-1 text-xs font-bold text-[var(--color-cyan-display)]">
                      {fieldErrors.parentPhone}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="student-grade"
                    className="mb-1.5 block text-sm font-extrabold"
                  >
                    {copy.studentForm.gradeLabel}
                  </label>
                  <select
                    id="student-grade"
                    name="gradeId"
                    value={gradeId}
                    onChange={(e) => handleGradeChange(e.target.value)}
                    className={fieldInputClassName}
                    required
                  >
                    <option value="">
                      {copy.studentForm.gradePlaceholder}
                    </option>
                    {gateState.catalog.grades.map((grade) => (
                      <option key={grade.id} value={grade.id}>
                        {grade.nameAr}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.gradeId ? (
                    <p className="mt-1.5 border border-[var(--color-border)] bg-[var(--color-flare-slab)] px-2.5 py-1 text-xs font-bold text-[var(--color-cyan-display)]">
                      {fieldErrors.gradeId}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="student-track"
                    className="mb-1.5 block text-sm font-extrabold"
                  >
                    {copy.studentForm.trackLabel}
                  </label>
                  <select
                    id="student-track"
                    name="trackId"
                    value={trackId}
                    disabled={!selectedGrade || !hasTracksForSelectedGrade}
                    onChange={(e) => setTrackId(e.target.value)}
                    className={cn(
                      fieldInputClassName,
                      !selectedGrade || !hasTracksForSelectedGrade
                        ? 'opacity-60'
                        : '',
                    )}
                    required
                  >
                    <option value="">
                      {!selectedGrade
                        ? copy.studentForm.selectGradeFirstHint
                        : hasTracksForSelectedGrade
                          ? copy.studentForm.trackPlaceholder
                          : copy.studentForm.noTracksForGradeHint}
                    </option>
                    {generalTracks.length > 0 ? (
                      <optgroup
                        label={copy.studentForm.generalSystemGroupLabel}
                      >
                        {generalTracks.map((track) => (
                          <option key={track.id} value={track.id}>
                            {track.nameAr}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                    {baccalaureateTracks.length > 0 ? (
                      <optgroup
                        label={copy.studentForm.baccalaureateSystemGroupLabel}
                      >
                        {baccalaureateTracks.map((track) => (
                          <option key={track.id} value={track.id}>
                            {track.nameAr}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                  </select>
                  {fieldErrors.trackId ? (
                    <p className="mt-1.5 border border-[var(--color-border)] bg-[var(--color-flare-slab)] px-2.5 py-1 text-xs font-bold text-[var(--color-cyan-display)]">
                      {fieldErrors.trackId}
                    </p>
                  ) : null}
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="student-governorate"
                    className="mb-1.5 block text-sm font-extrabold"
                  >
                    {copy.studentForm.governorateLabel}
                  </label>
                  <select
                    id="student-governorate"
                    name="governorate"
                    value={governorate}
                    onChange={(e) =>
                      setGovernorate(e.target.value as EgyptianGovernorate | '')
                    }
                    className={fieldInputClassName}
                    required
                  >
                    <option value="">
                      {copy.studentForm.governoratePlaceholder}
                    </option>
                    {EGYPTIAN_GOVERNORATES.map((gov) => (
                      <option key={gov.code} value={gov.code}>
                        {gov.nameAr}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.governorate ? (
                    <p className="mt-1.5 border border-[var(--color-border)] bg-[var(--color-flare-slab)] px-2.5 py-1 text-xs font-bold text-[var(--color-cyan-display)]">
                      {fieldErrors.governorate}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-[var(--color-border)] pt-4">
                <Button type="submit" size="lg" disabled={submitting}>
                  <span>
                    {submitting
                      ? copy.studentForm.submittingLabel
                      : copy.studentForm.submitCta}
                  </span>
                  <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                </Button>
              </div>
            </form>
          ) : (
            <section className="space-y-5 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6">
              <div className="border-b-2 border-[var(--color-border)] pb-4">
                <h2 className="text-xl font-black">
                  {'// '}
                  {copy.teacherConfirm.title}
                </h2>
                <p className="mt-2 font-body text-sm font-bold leading-relaxed">
                  {copy.teacherConfirm.description}
                </p>
              </div>

              <div>
                <h3 className="text-sm font-extrabold">
                  {copy.teacherConfirm.requirementsHeading}
                </h3>
                <ul className="mt-3 space-y-2 border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] p-4 font-body text-sm font-bold text-[var(--color-on-flare)]">
                  {copy.teacherConfirm.requirements.map((item) => (
                    <li key={item}>
                      {'// '}
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[var(--color-border)] pt-4">
                <Button
                  variant="outline"
                  disabled={submitting}
                  onClick={() => setSelectedPath('STUDENT')}
                >
                  {copy.teacherConfirm.backToChoiceCta}
                </Button>
                <Button
                  size="lg"
                  disabled={submitting}
                  onClick={() => void handleTeacherConfirm()}
                >
                  <span>
                    {submitting
                      ? copy.teacherConfirm.confirmingLabel
                      : copy.teacherConfirm.confirmCta}
                  </span>
                  <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                </Button>
              </div>
            </section>
          )}
        </div>
      ) : null}
    </WorkspaceFrame>
  );
}
