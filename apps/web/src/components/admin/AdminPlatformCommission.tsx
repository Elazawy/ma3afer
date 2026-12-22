'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  formatCommissionRateBps,
  parsePercentInputToBps,
  type PlatformCommissionSettings,
  type TeacherCommissionSummary,
} from '@ma3afer/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import {
  fetchAdminPlatformCommission,
  updateGlobalPlatformCommission,
  updateTeacherPlatformCommission,
} from '@/lib/api/admin-platform-commission';

interface AdminPlatformCommissionProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type Feedback =
  | { kind: 'idle' }
  | { kind: 'saved'; message: string }
  | { kind: 'error'; message: string };

function formatTeacherLabel(teacher: TeacherCommissionSummary): string {
  if (teacher.displayName) {
    return `${teacher.displayName} · ${teacher.email || teacher.id}`;
  }
  return teacher.email || teacher.id;
}

function formatOptionalRate(bps: number | null): string {
  return bps !== null ? formatCommissionRateBps(bps) : '';
}

function FeedbackNotice({
  feedback,
}: {
  feedback: Feedback;
}): React.JSX.Element | null {
  if (feedback.kind === 'saved') {
    return (
      <p role="status" className="text-sm font-bold">
        {feedback.message}
      </p>
    );
  }
  if (feedback.kind === 'error') {
    return (
      <p role="alert" className="text-sm font-bold text-accent">
        {feedback.message}
      </p>
    );
  }
  return null;
}

export function AdminPlatformCommission({
  messages,
  apiBaseUrl,
}: AdminPlatformCommissionProps): React.JSX.Element {
  const copy = messages.platformCommission;
  const [settings, setSettings] = useState<
    PlatformCommissionSettings | null | undefined
  >(undefined);
  const [refreshing, setRefreshing] = useState(false);

  const [globalInput, setGlobalInput] = useState('');
  const [globalDirty, setGlobalDirty] = useState(false);
  const [globalFieldError, setGlobalFieldError] = useState<string | null>(null);
  const [globalBusy, setGlobalBusy] = useState(false);
  const [globalFeedback, setGlobalFeedback] = useState<Feedback>({
    kind: 'idle',
  });

  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [overrideInput, setOverrideInput] = useState('');
  const [overrideFieldError, setOverrideFieldError] = useState<string | null>(
    null,
  );
  const [overrideBusy, setOverrideBusy] = useState<'save' | 'clear' | null>(
    null,
  );
  const [overrideFeedback, setOverrideFeedback] = useState<Feedback>({
    kind: 'idle',
  });

  const applySnapshot = useCallback((next: PlatformCommissionSettings) => {
    setSettings(next);
    setGlobalInput(formatCommissionRateBps(next.globalCommissionRateBps));
    setGlobalDirty(false);
    setSelectedTeacherId((prev) => {
      if (!prev) return '';
      const stillPresent = next.teachers.find((t) => t.id === prev);
      if (!stillPresent) {
        setOverrideInput('');
        return '';
      }
      setOverrideInput(
        formatOptionalRate(stillPresent.overrideCommissionRateBps),
      );
      return prev;
    });
  }, []);

  const loadSettings = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setSettings(undefined);
      }
      const result = await fetchAdminPlatformCommission(apiBaseUrl);
      setRefreshing(false);
      if (!result.ok) {
        if (!isRefresh) setSettings(null);
        else
          setOverrideFeedback({
            kind: 'error',
            message: copy.loadFailed,
          });
        return;
      }
      applySnapshot(result.data);
    },
    [apiBaseUrl, applySnapshot, copy.loadFailed],
  );

  useEffect(() => {
    let active = true;
    void fetchAdminPlatformCommission(apiBaseUrl).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setSettings(null);
        return;
      }
      applySnapshot(result.data);
    });
    return () => {
      active = false;
    };
  }, [apiBaseUrl, applySnapshot]);

  if (settings === undefined) {
    return (
      <div
        dir="rtl"
        role="status"
        aria-busy="true"
        className="rounded-2xl border border-line bg-canvas p-4 sm:p-6 text-base font-bold"
      >
        {copy.loading}
      </div>
    );
  }

  if (settings === null) {
    return (
      <div
        dir="rtl"
        className="space-y-3 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
      >
        <p role="alert" className="text-base font-bold text-accent">
          {copy.loadFailed}
        </p>
        <Button variant="outline" onClick={() => void loadSettings(false)}>
          {messages.workspace.retryCta}
        </Button>
      </div>
    );
  }

  const selectedTeacher =
    settings.teachers.find((teacher) => teacher.id === selectedTeacherId) ??
    null;

  function handleSelectTeacher(teacherId: string) {
    setSelectedTeacherId(teacherId);
    setOverrideFieldError(null);
    setOverrideFeedback({ kind: 'idle' });
    const next = settings?.teachers.find((t) => t.id === teacherId) ?? null;
    setOverrideInput(
      next ? formatOptionalRate(next.overrideCommissionRateBps) : '',
    );
  }

  async function handleSaveGlobal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (globalBusy) return;
    setGlobalFeedback({ kind: 'idle' });
    const parsed = parsePercentInputToBps(globalInput);
    if (!parsed.ok) {
      setGlobalFieldError(copy.invalidRate);
      return;
    }
    setGlobalFieldError(null);
    setGlobalBusy(true);
    const result = await updateGlobalPlatformCommission(
      { commissionRateBps: parsed.bps },
      apiBaseUrl,
    );
    setGlobalBusy(false);
    if (!result.ok) {
      setGlobalFeedback({
        kind: 'error',
        message: result.message || copy.globalSaveFailed,
      });
      return;
    }
    applySnapshot(result.data);
    setGlobalFeedback({ kind: 'saved', message: copy.globalSaved });
  }

  function mergeTeacherUpdate(
    globalCommissionRateBps: number,
    updated: TeacherCommissionSummary,
  ) {
    setSettings((prev) => {
      if (!prev) return prev;
      return {
        globalCommissionRateBps,
        teachers: prev.teachers.map((item) => {
          if (item.id === updated.id) return updated;
          return {
            ...item,
            effectiveCommissionRateBps:
              item.overrideCommissionRateBps ?? globalCommissionRateBps,
          };
        }),
      };
    });
    if (!globalDirty) {
      setGlobalInput(formatCommissionRateBps(globalCommissionRateBps));
    }
  }

  async function handleSaveOverride(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTeacher || overrideBusy) return;
    setOverrideFeedback({ kind: 'idle' });
    const parsed = parsePercentInputToBps(overrideInput);
    if (!parsed.ok) {
      setOverrideFieldError(
        parsed.reason === 'empty' ? copy.emptyOverride : copy.invalidRate,
      );
      return;
    }
    setOverrideFieldError(null);
    setOverrideBusy('save');
    const result = await updateTeacherPlatformCommission(
      selectedTeacher.id,
      { commissionRateBps: parsed.bps },
      apiBaseUrl,
    );
    setOverrideBusy(null);
    if (!result.ok) {
      setOverrideFeedback({
        kind: 'error',
        message: result.message || copy.overrideSaveFailed,
      });
      return;
    }
    mergeTeacherUpdate(
      result.data.globalCommissionRateBps,
      result.data.teacher,
    );
    setOverrideInput(
      formatOptionalRate(result.data.teacher.overrideCommissionRateBps),
    );
    setOverrideFeedback({ kind: 'saved', message: copy.overrideSaved });
  }

  async function handleClearOverride() {
    if (!selectedTeacher || overrideBusy) return;
    setOverrideFieldError(null);
    setOverrideFeedback({ kind: 'idle' });
    setOverrideBusy('clear');
    const result = await updateTeacherPlatformCommission(
      selectedTeacher.id,
      { commissionRateBps: null },
      apiBaseUrl,
    );
    setOverrideBusy(null);
    if (!result.ok) {
      setOverrideFeedback({
        kind: 'error',
        message: result.message || copy.overrideSaveFailed,
      });
      return;
    }
    mergeTeacherUpdate(
      result.data.globalCommissionRateBps,
      result.data.teacher,
    );
    setOverrideInput('');
    setOverrideFeedback({ kind: 'saved', message: copy.overrideCleared });
  }

  return (
    <div dir="rtl" className="space-y-6">
      <section
        aria-labelledby="global-commission-heading"
        className="space-y-5 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
      >
        <div>
          <h2
            id="global-commission-heading"
            className="studio-title text-xl font-extrabold"
          >
            {copy.heading}
          </h2>
          <p className="mt-2 max-w-prose text-base leading-loose text-muted">
            {copy.hint}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-subtle p-4">
          <span className="text-sm font-bold text-muted">
            {copy.currentGlobal}
          </span>
          <bdi dir="ltr" className="text-xl font-extrabold tabular-nums">
            {formatCommissionRateBps(settings.globalCommissionRateBps)}%
          </bdi>
        </div>

        <form
          onSubmit={handleSaveGlobal}
          aria-busy={globalBusy}
          className="space-y-4"
        >
          <div className="max-w-sm">
            <label
              htmlFor="global-commission-rate"
              className="block text-sm font-bold"
            >
              {copy.globalRateLabel}
            </label>
            <input
              id="global-commission-rate"
              name="globalCommissionRate"
              dir="ltr"
              inputMode="decimal"
              disabled={globalBusy}
              className="studio-field mt-2 tabular-nums"
              value={globalInput}
              onChange={(event) => {
                setGlobalInput(event.target.value);
                setGlobalDirty(true);
                setGlobalFieldError(null);
                setGlobalFeedback({ kind: 'idle' });
              }}
              aria-invalid={Boolean(globalFieldError)}
              aria-describedby={
                globalFieldError
                  ? 'global-commission-error'
                  : 'global-commission-hint'
              }
            />
            <p
              id="global-commission-hint"
              className="mt-2 text-xs text-muted leading-relaxed"
            >
              {copy.rateHint}
            </p>
            {globalFieldError && (
              <p
                id="global-commission-error"
                role="alert"
                className="mt-2 text-sm font-bold text-accent"
              >
                {globalFieldError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={globalBusy}>
              {globalBusy ? copy.saving : copy.saveGlobal}
            </Button>
            <FeedbackNotice feedback={globalFeedback} />
          </div>
        </form>
      </section>

      <section
        aria-labelledby="teacher-commission-heading"
        className="space-y-5 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="teacher-commission-heading"
              className="studio-title text-xl font-extrabold"
            >
              {copy.teachersHeading}
            </h2>
            <p className="mt-2 max-w-prose text-base leading-loose text-muted">
              {copy.teachersHint}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshing || globalBusy || overrideBusy !== null}
            onClick={() => void loadSettings(true)}
          >
            {copy.refresh}
          </Button>
        </div>

        {settings.teachers.length === 0 ? (
          <p className="text-base text-muted">{copy.emptyTeachers}</p>
        ) : (
          <>
            <div className="max-w-xl space-y-2">
              <label
                htmlFor="commission-teacher-select"
                className="block text-sm font-bold"
              >
                {copy.teacherLabel}
              </label>
              <select
                id="commission-teacher-select"
                className="studio-field"
                value={selectedTeacherId}
                disabled={refreshing || overrideBusy !== null}
                onChange={(event) => handleSelectTeacher(event.target.value)}
              >
                <option value="">{copy.chooseTeacher}</option>
                {settings.teachers.map((teacher) => {
                  const hasOverride =
                    teacher.overrideCommissionRateBps !== null;
                  const rateLabel = hasOverride
                    ? `${copy.optionOverridePrefix} ${formatCommissionRateBps(teacher.overrideCommissionRateBps!)}%`
                    : `${copy.optionDefaultPrefix} ${formatCommissionRateBps(teacher.effectiveCommissionRateBps)}%`;
                  return (
                    <option key={teacher.id} value={teacher.id}>
                      {formatTeacherLabel(teacher)} · {rateLabel}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedTeacher && (
              <div className="space-y-5 border-t border-line pt-5">
                <dl className="grid gap-4 rounded-xl bg-subtle p-4 sm:grid-cols-3">
                  <div className="space-y-1">
                    <dt className="text-xs font-bold text-muted">
                      {copy.summaryGlobal}
                    </dt>
                    <dd className="text-lg font-extrabold">
                      <bdi dir="ltr" className="tabular-nums">
                        {formatCommissionRateBps(
                          settings.globalCommissionRateBps,
                        )}
                        %
                      </bdi>
                    </dd>
                  </div>

                  <div className="space-y-1">
                    <dt className="text-xs font-bold text-muted">
                      {copy.summaryOverride}
                    </dt>
                    <dd className="flex flex-wrap items-center gap-2 text-lg font-extrabold">
                      {selectedTeacher.overrideCommissionRateBps !== null ? (
                        <>
                          <bdi dir="ltr" className="tabular-nums">
                            {formatCommissionRateBps(
                              selectedTeacher.overrideCommissionRateBps,
                            )}
                            %
                          </bdi>
                          <Badge variant="accent">{copy.overrideBadge}</Badge>
                        </>
                      ) : (
                        <span className="text-base font-bold text-muted">
                          {copy.noOverride}
                        </span>
                      )}
                    </dd>
                  </div>

                  <div className="space-y-1">
                    <dt className="text-xs font-bold text-muted">
                      {copy.summaryEffective}
                    </dt>
                    <dd className="space-y-1">
                      <div className="text-lg font-extrabold">
                        <bdi dir="ltr" className="tabular-nums">
                          {formatCommissionRateBps(
                            selectedTeacher.effectiveCommissionRateBps,
                          )}
                          %
                        </bdi>
                      </div>
                      <p className="text-xs font-semibold text-muted">
                        {selectedTeacher.overrideCommissionRateBps !== null
                          ? copy.sourceOverride
                          : copy.sourceGlobal}
                      </p>
                    </dd>
                  </div>
                </dl>

                <form
                  onSubmit={handleSaveOverride}
                  aria-busy={overrideBusy !== null}
                  className="space-y-4"
                >
                  <div className="max-w-sm">
                    <label
                      htmlFor="teacher-commission-override"
                      className="block text-sm font-bold"
                    >
                      {copy.overrideRateLabel}
                    </label>
                    <input
                      id="teacher-commission-override"
                      name="teacherCommissionOverride"
                      dir="ltr"
                      inputMode="decimal"
                      placeholder={copy.overridePlaceholder}
                      disabled={overrideBusy !== null}
                      className="studio-field mt-2 tabular-nums"
                      value={overrideInput}
                      onChange={(event) => {
                        setOverrideInput(event.target.value);
                        setOverrideFieldError(null);
                        setOverrideFeedback({ kind: 'idle' });
                      }}
                      aria-invalid={Boolean(overrideFieldError)}
                      aria-describedby={
                        overrideFieldError
                          ? 'teacher-commission-error'
                          : 'teacher-commission-hint'
                      }
                    />
                    <p
                      id="teacher-commission-hint"
                      className="mt-2 text-xs text-muted leading-relaxed"
                    >
                      {copy.rateHint}
                    </p>
                    {overrideFieldError && (
                      <p
                        id="teacher-commission-error"
                        role="alert"
                        className="mt-2 text-sm font-bold text-accent"
                      >
                        {overrideFieldError}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Button type="submit" disabled={overrideBusy !== null}>
                      {overrideBusy === 'save'
                        ? copy.saving
                        : selectedTeacher.overrideCommissionRateBps !== null
                          ? copy.updateOverride
                          : copy.addOverride}
                    </Button>
                    {selectedTeacher.overrideCommissionRateBps !== null && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={overrideBusy !== null}
                        onClick={() => void handleClearOverride()}
                      >
                        {overrideBusy === 'clear'
                          ? copy.clearing
                          : copy.clearOverride}
                      </Button>
                    )}
                  </div>

                  <FeedbackNotice feedback={overrideFeedback} />
                </form>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
