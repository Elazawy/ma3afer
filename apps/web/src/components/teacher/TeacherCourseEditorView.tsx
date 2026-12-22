'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  teacherEditorLimits,
  updateCourseDraftInputSchema,
  type AccessExpiryBounds,
  type ViewLimitBounds,
  type CoursePackage,
  type CourseSection,
  type CurrentUser,
  type PermittedSubjectOfferingItem,
  type TeacherCourse,
} from '@ma3afer/shared';
import { ArrowRight, BookOpenCheck, Save } from 'lucide-react';
import {
  resolveAuthenticatedHomeRoute,
  useWorkspaceSignOut,
} from '@/components/shell/useWorkspaceSignOut';
import { WorkspaceFrame } from '@/components/shell/WorkspaceFrame';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { fetchCurrentSession } from '@/lib/api/auth';
import {
  fetchTeacherCourse,
  updateTeacherCourseDraft,
} from '@/lib/api/teacher-courses';
import { CourseAccessEditor } from './CourseAccessEditor';
import { CloneCourseForm } from './CloneCourseForm';
import { CoursePackages } from './CoursePackages';
import { CourseStudents } from './CourseStudents';
import { CourseDraftFormFields } from './CourseDraftFormFields';
import { TeacherCourseModerationPanel } from './TeacherCourseModerationPanel';
import { TeacherCourseOutlineSection } from './TeacherCourseOutlineSection';
import { formatLecturePriceDisplay } from './course-outline-helpers';
import {
  COURSE_STATUS_BADGE_VARIANT,
  buildAcademicYearOptions,
  clearCourseFieldError,
  mapCourseMutationError,
  resolveTeacherGateRedirect,
  validateCourseDraftForm,
  type CourseDraftFormValues,
  type CourseFormFieldErrors,
  type CourseFormFieldKey,
} from './course-form-helpers';

interface TeacherCourseEditorViewProps {
  courseId: string;
  messages: AppMessages;
  apiBaseUrl?: string;
}

type EditorState =
  | { kind: 'loading' }
  | { kind: 'redirect'; to: string }
  | { kind: 'error' }
  | { kind: 'not_found'; user: CurrentUser }
  | {
      kind: 'ready';
      user: CurrentUser;
      course: TeacherCourse;
      permittedOfferings: PermittedSubjectOfferingItem[];
      sections: CourseSection[];
      packages: CoursePackage[];
      accessExpiryBounds?: AccessExpiryBounds;
      viewLimitBounds?: ViewLimitBounds;
      minLecturePricePiasters: number;
      approvedCoursesCount: number;
    };

const EMPTY_FORM_VALUES: CourseDraftFormValues = {
  subjectOfferingId: '',
  academicYear: '',
  title: '',
  description: '',
};

export function TeacherCourseEditorView({
  courseId,
  messages,
  apiBaseUrl,
}: TeacherCourseEditorViewProps): React.JSX.Element {
  const router = useRouter();
  const { signingOut, handleSignOut } = useWorkspaceSignOut(apiBaseUrl);
  const copy = messages.teacherCourses;

  const [state, setState] = useState<EditorState>({ kind: 'loading' });
  const [formValues, setFormValues] =
    useState<CourseDraftFormValues>(EMPTY_FORM_VALUES);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<CourseFormFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const updateMinimum = (nextMinPrice: number) =>
    setState((prev) =>
      prev.kind === 'ready'
        ? { ...prev, minLecturePricePiasters: nextMinPrice }
        : prev,
    );

  async function refreshLimits() {
    const result = await fetchTeacherCourse(courseId, { baseUrl: apiBaseUrl });
    if (result.state !== 'ok') return;
    const { minLecturePricePiasters, accessExpiryBounds, viewLimitBounds } =
      result.data;
    setState((prev) =>
      prev.kind === 'ready' && prev.course.id === courseId
        ? {
            ...prev,
            minLecturePricePiasters,
            accessExpiryBounds,
            viewLimitBounds,
          }
        : prev,
    );
  }

  const hydrateFormFromCourse = useCallback((course: TeacherCourse) => {
    setFormValues({
      subjectOfferingId: course.subjectOfferingId,
      academicYear: course.academicYear,
      title: course.title,
      description: course.description ?? '',
    });
    setFieldErrors({});
    setFormError(null);
  }, []);

  const loadEditorState = useCallback(async (): Promise<EditorState> => {
    const [session, courseResult] = await Promise.all([
      fetchCurrentSession({ baseUrl: apiBaseUrl }),
      fetchTeacherCourse(courseId, { baseUrl: apiBaseUrl }),
    ]);

    const redirectTo = await resolveTeacherGateRedirect(
      [session.state, courseResult.state],
      async () =>
        session.state === 'authenticated'
          ? resolveAuthenticatedHomeRoute(session.user)
          : null,
    );
    if (redirectTo) {
      return { kind: 'redirect', to: redirectTo };
    }

    if (session.state !== 'authenticated') {
      return { kind: 'error' };
    }

    if (courseResult.state === 'not_found') {
      return { kind: 'not_found', user: session.user };
    }

    if (courseResult.state !== 'ok') {
      return { kind: 'error' };
    }

    return {
      kind: 'ready',
      user: session.user,
      course: courseResult.data.course,
      permittedOfferings: courseResult.data.permittedOfferings,
      sections: courseResult.data.sections,
      packages: courseResult.data.packages,
      viewLimitBounds: courseResult.data.viewLimitBounds,
      accessExpiryBounds: courseResult.data.accessExpiryBounds,
      minLecturePricePiasters: courseResult.data.minLecturePricePiasters,
      approvedCoursesCount: courseResult.data.approvedCoursesCount,
    };
  }, [apiBaseUrl, courseId]);

  useEffect(() => {
    let active = true;
    void loadEditorState().then((next) => {
      if (!active) {
        return;
      }
      if (next.kind === 'ready') {
        hydrateFormFromCourse(next.course);
      }
      setState(next);
    });
    return () => {
      active = false;
    };
  }, [hydrateFormFromCourse, loadEditorState]);

  useEffect(() => {
    if (state.kind === 'redirect') {
      router.replace(state.to);
    }
  }, [router, state]);

  const handleRetry = useCallback(() => {
    setState({ kind: 'loading' });
    setSaveSuccess(false);
    void loadEditorState().then((next) => {
      if (next.kind === 'ready') {
        hydrateFormFromCourse(next.course);
      }
      setState(next);
    });
  }, [hydrateFormFromCourse, loadEditorState]);

  const handleFieldChange = (field: CourseFormFieldKey, value: string) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => clearCourseFieldError(prev, field));
    setFormError(null);
    setSaveSuccess(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (state.kind !== 'ready' || state.course.status !== 'DRAFT') {
      return;
    }

    setFormError(null);
    setSaveSuccess(false);

    const validated = validateCourseDraftForm(
      updateCourseDraftInputSchema,
      formValues,
      copy.errors,
      copy.errors.updateFailed,
    );

    if (!validated.ok) {
      setFieldErrors(validated.fieldErrors);
      setFormError(validated.formError);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const result = await updateTeacherCourseDraft(courseId, validated.data, {
        baseUrl: apiBaseUrl,
      });

      if (!result.ok) {
        const mapped = mapCourseMutationError(
          result,
          copy.errors,
          copy.errors.updateFailed,
        );
        setFieldErrors(mapped.fieldErrors);
        setFormError(mapped.formError);
        return;
      }

      const updated = result.data.course;
      setState((prev) =>
        prev.kind === 'ready' ? { ...prev, course: updated } : prev,
      );
      hydrateFormFromCourse(updated);
      setSaveSuccess(true);
    } finally {
      setSaving(false);
    }
  };

  const yearOptions = useMemo(
    () =>
      state.kind === 'ready'
        ? buildAcademicYearOptions(state.course.academicYear)
        : [],
    [state],
  );

  const activeUser =
    state.kind === 'ready' || state.kind === 'not_found' ? state.user : null;

  return (
    <WorkspaceFrame
      messages={messages}
      title={copy.editor.pageTitle}
      subtitle={copy.editor.pageSubtitle}
      badgeLabel={
        state.kind === 'ready' ? copy.statuses[state.course.status] : undefined
      }
      badgeVariant={
        state.kind === 'ready'
          ? COURSE_STATUS_BADGE_VARIANT[state.course.status]
          : 'ink'
      }
      user={activeUser}
      onSignOut={activeUser ? handleSignOut : undefined}
      signingOut={signingOut}
    >
      {state.kind === 'loading' || state.kind === 'redirect' ? (
        <div
          role="status"
          aria-busy="true"
          className="rounded-2xl border border-line bg-canvas p-4 sm:p-6 text-base font-bold"
        >
          {copy.editor.loadingMessage}
        </div>
      ) : null}

      {state.kind === 'error' ? (
        <div className="space-y-4 rounded-2xl border border-transparent bg-tint p-6 text-accent">
          <p role="alert" className="text-base font-bold">
            {copy.editor.loadError}
          </p>
          <Button variant="inverted" onClick={handleRetry}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {state.kind === 'not_found' ? (
        <div className="space-y-4 rounded-2xl border border-line bg-canvas p-6">
          <h2 className="text-xl font-extrabold text-ink">
            {copy.editor.notFoundTitle}
          </h2>
          <p className="text-sm font-medium text-muted">
            {copy.editor.notFoundBody}
          </p>
          <Link
            href="/teacher"
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.editor.backToDashboardCta}</span>
          </Link>
        </div>
      ) : null}

      {state.kind === 'ready' ? (
        <div className="space-y-6">
          <div>
            <Link
              href="/teacher"
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.editor.backToDashboardCta}</span>
            </Link>
          </div>

          <CourseStudents
            key={`students-${state.course.id}-${state.course.status}`}
            courseId={state.course.id}
            packages={state.packages}
            messages={messages}
            apiBaseUrl={apiBaseUrl}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section
              aria-labelledby="course-editor-form-heading"
              className="rounded-2xl border border-line bg-canvas p-4 sm:p-6 lg:col-span-7"
            >
              <div className="border-b border-line pb-4">
                <h2
                  id="course-editor-form-heading"
                  className="flex items-center gap-2 text-xl font-extrabold"
                >
                  <BookOpenCheck
                    className="h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{copy.editor.formHeading}</span>
                </h2>
              </div>

              {(() => {
                const isDraft = state.course.status === 'DRAFT';
                const isCurrentOfferingPermitted =
                  state.permittedOfferings.some(
                    (item) => item.id === state.course.subjectOfferingId,
                  );
                const revokedCurrentOffering = isCurrentOfferingPermitted
                  ? null
                  : state.course.subjectOffering;

                return (
                  <form
                    noValidate
                    onSubmit={(e) => void handleSubmit(e)}
                    className="mt-5 space-y-5"
                  >
                    {!isDraft ? (
                      <p
                        role="status"
                        className="rounded-xl bg-tint px-4 py-3 text-sm font-bold text-accent"
                      >
                        {copy.editor.nonDraftReadOnlyNotice}
                      </p>
                    ) : null}

                    {isDraft && !isCurrentOfferingPermitted ? (
                      <p
                        role="status"
                        className="rounded-xl border border-line bg-subtle px-4 py-3 text-sm font-semibold text-ink"
                      >
                        {copy.editor.revokedOfferingNotice}
                      </p>
                    ) : null}

                    {saveSuccess ? (
                      <p
                        role="status"
                        className="rounded-xl border border-line bg-subtle px-4 py-3 text-sm font-extrabold text-ink"
                      >
                        {copy.notices.updatedSuccess}
                      </p>
                    ) : null}

                    {formError ? (
                      <p
                        role="alert"
                        className="rounded-xl bg-tint px-4 py-3 text-sm font-bold text-accent"
                      >
                        {formError}
                      </p>
                    ) : null}

                    <CourseDraftFormFields
                      idPrefix="edit-course"
                      copy={copy}
                      permittedOfferings={state.permittedOfferings}
                      revokedCurrentOffering={revokedCurrentOffering}
                      academicYearOptions={yearOptions}
                      values={formValues}
                      disabled={saving || !isDraft}
                      fieldErrors={fieldErrors}
                      onFieldChange={handleFieldChange}
                    />

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <Button type="submit" disabled={saving || !isDraft}>
                        <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {saving
                            ? copy.editor.savingChangesLabel
                            : copy.editor.saveChangesCta}
                        </span>
                      </Button>
                    </div>
                  </form>
                );
              })()}
            </section>

            <aside className="space-y-6 lg:col-span-5">
              <TeacherCourseModerationPanel
                course={state.course}
                approvedCoursesCount={state.approvedCoursesCount}
                copy={copy}
                apiBaseUrl={apiBaseUrl}
                onRefreshLimits={refreshLimits}
                onCourseUpdated={(updatedCourse) => {
                  setState((prev) =>
                    prev.kind === 'ready'
                      ? { ...prev, course: updatedCourse }
                      : prev,
                  );
                  hydrateFormFromCourse(updatedCourse);
                  setSaveSuccess(false);
                }}
              />

              <CloneCourseForm
                key={state.course.id + state.course.academicYear}
                course={state.course}
                copy={copy}
                apiBaseUrl={apiBaseUrl}
              />

              <section
                aria-labelledby="course-summary-heading"
                className="rounded-2xl border border-line bg-canvas"
              >
                <div className="border-b border-line px-5 py-5">
                  <h2
                    id="course-summary-heading"
                    className="text-lg font-extrabold"
                  >
                    {copy.editor.summaryHeading}
                  </h2>
                </div>

                <dl className="divide-y divide-line">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.editor.subjectLabel}
                    </dt>
                    <dd className="text-sm font-extrabold text-ink">
                      {state.course.subjectOffering.subject.nameAr}
                    </dd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.editor.gradeLabel}
                    </dt>
                    <dd className="text-sm font-bold text-ink">
                      {state.course.subjectOffering.grade.nameAr}
                    </dd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.editor.trackLabel}
                    </dt>
                    <dd className="text-sm font-bold text-ink">
                      {state.course.subjectOffering.track.nameAr}
                    </dd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.editor.systemLabel}
                    </dt>
                    <dd className="text-sm font-bold text-ink">
                      {
                        copy.systemLabels[
                          state.course.subjectOffering.track.system
                        ]
                      }
                    </dd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.academicYearLabel}
                    </dt>
                    <dd>
                      <bdi
                        dir="ltr"
                        className="tabular-nums font-mono text-sm font-bold text-ink"
                      >
                        {state.course.academicYear}
                      </bdi>
                    </dd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.editor.statusLabel}
                    </dt>
                    <dd>
                      <Badge
                        variant={
                          COURSE_STATUS_BADGE_VARIANT[state.course.status]
                        }
                      >
                        {copy.statuses[state.course.status]}
                      </Badge>
                    </dd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.editor.sectionsCountLabel}
                    </dt>
                    <dd>
                      <bdi
                        dir="ltr"
                        className="tabular-nums font-mono text-sm font-bold text-ink"
                      >
                        {state.sections.length}
                      </bdi>
                    </dd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.editor.lecturesCountLabel}
                    </dt>
                    <dd>
                      <bdi
                        dir="ltr"
                        className="tabular-nums font-mono text-sm font-bold text-ink"
                      >
                        {state.sections.reduce(
                          (sum, section) => sum + section.lectures.length,
                          0,
                        )}
                      </bdi>
                    </dd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <dt className="text-sm font-semibold text-muted">
                      {copy.editor.minLecturePriceLabel}
                    </dt>
                    <dd>
                      <bdi
                        dir="ltr"
                        className="tabular-nums font-mono text-sm font-bold text-ink"
                      >
                        {formatLecturePriceDisplay(
                          state.minLecturePricePiasters,
                          copy.outline.currencyUnit,
                        )}
                      </bdi>
                    </dd>
                  </div>

                  {(() => {
                    const createdAt = formatLocalizedTimestamp(
                      state.course.createdAt,
                    );
                    const updatedAt = formatLocalizedTimestamp(
                      state.course.updatedAt,
                    );
                    return (
                      <>
                        {createdAt ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                            <dt className="text-sm font-semibold text-muted">
                              {copy.createdAtLabel}
                            </dt>
                            <dd>
                              <bdi
                                dir="ltr"
                                className="tabular-nums font-mono text-sm font-medium"
                              >
                                {createdAt}
                              </bdi>
                            </dd>
                          </div>
                        ) : null}
                        {updatedAt ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                            <dt className="text-sm font-semibold text-muted">
                              {copy.updatedAtLabel}
                            </dt>
                            <dd>
                              <bdi
                                dir="ltr"
                                className="tabular-nums font-mono text-sm font-medium"
                              >
                                {updatedAt}
                              </bdi>
                            </dd>
                          </div>
                        ) : null}
                      </>
                    );
                  })()}
                </dl>
              </section>

              <section className="rounded-2xl border border-line bg-subtle p-5 text-ink">
                <h3 className="text-base font-extrabold">
                  {copy.editor.nextStepsHeading}
                </h3>
                <p className="mt-2 text-sm font-medium leading-loose">
                  {copy.editor.nextStepsBody}
                </p>
              </section>
            </aside>
          </div>

          {state.accessExpiryBounds &&
            (state.course.status === 'DRAFT' ||
              state.course.status === 'PUBLISHED') && (
              <CourseAccessEditor
                key={state.course.id + state.course.academicYear}
                course={state.course}
                sections={state.sections}
                packages={state.packages}
                bounds={state.accessExpiryBounds}
                viewBounds={state.viewLimitBounds}
                messages={messages}
                apiBaseUrl={apiBaseUrl}
                onRefreshLimits={refreshLimits}
                onLimitsChanged={(limits) =>
                  setState((prev) =>
                    prev.kind === 'ready' && prev.course.id === state.course.id
                      ? { ...prev, ...teacherEditorLimits(limits) }
                      : prev,
                  )
                }
                onSaved={({ targetType, targetId }, changes) =>
                  setState((prev) => {
                    if (
                      prev.kind !== 'ready' ||
                      prev.course.id !== state.course.id
                    )
                      return prev;
                    if (targetType === 'PACKAGE')
                      return {
                        ...prev,
                        packages: prev.packages.map((pkg) =>
                          pkg.id === targetId ? { ...pkg, ...changes } : pkg,
                        ),
                      };
                    return {
                      ...prev,
                      sections: prev.sections.map((section) => ({
                        ...section,
                        lectures: section.lectures.map((lecture) =>
                          lecture.id === targetId
                            ? { ...lecture, ...changes }
                            : lecture,
                        ),
                      })),
                    };
                  })
                }
              />
            )}

          <CoursePackages
            key={state.course.id}
            course={state.course}
            sections={state.sections}
            packages={state.packages}
            minPricePiasters={state.minLecturePricePiasters}
            onMinPriceUpdated={updateMinimum}
            copy={copy}
            apiBaseUrl={apiBaseUrl}
            onSave={(saved) =>
              setState((prev) => {
                if (prev.kind !== 'ready' || prev.course.id !== state.course.id)
                  return prev;
                const packages = prev.packages.some(
                  (pkg) => pkg.id === saved.id,
                )
                  ? prev.packages.map((pkg) =>
                      pkg.id === saved.id ? saved : pkg,
                    )
                  : [...prev.packages, saved];
                return { ...prev, packages };
              })
            }
          />

          <TeacherCourseOutlineSection
            courseId={state.course.id}
            isDraft={state.course.status === 'DRAFT'}
            canAddOutlineContent={
              state.course.status === 'DRAFT' ||
              state.course.status === 'PUBLISHED'
            }
            sections={state.sections}
            minLecturePricePiasters={state.minLecturePricePiasters}
            copy={copy.outline}
            questionsCopy={messages.lectureQuestions}
            apiBaseUrl={apiBaseUrl}
            onOutlineChange={(updater) =>
              setState((prev) => {
                if (prev.kind !== 'ready') {
                  return prev;
                }
                const nextSections =
                  typeof updater === 'function'
                    ? updater(prev.sections)
                    : updater;
                return nextSections === prev.sections
                  ? prev
                  : { ...prev, sections: nextSections };
              })
            }
            onMinPriceUpdated={updateMinimum}
          />
        </div>
      ) : null}
    </WorkspaceFrame>
  );
}
