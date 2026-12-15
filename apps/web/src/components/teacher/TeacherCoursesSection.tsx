'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD,
  createCourseDraftInputSchema,
  type TeacherCourse,
  type TeacherCoursesResponse,
} from '@ma3afer/shared';
import {
  BookPlus,
  ExternalLink,
  FilePenLine,
  GraduationCap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { createTeacherCourseDraft } from '@/lib/api/teacher-courses';
import { CourseDraftFormFields } from './CourseDraftFormFields';
import {
  COURSE_STATUS_BADGE_VARIANT,
  buildAcademicYearOptions,
  clearCourseFieldError,
  mapCourseMutationError,
  validateCourseDraftForm,
  type CourseDraftFormValues,
  type CourseFormFieldErrors,
  type CourseFormFieldKey,
} from './course-form-helpers';

interface TeacherCoursesSectionProps {
  messages: AppMessages;
  coursesData: TeacherCoursesResponse | null;
  coursesLoadError: boolean;
  onRetryCourses: () => void;
  onCourseCreated: (course: TeacherCourse) => void;
  apiBaseUrl?: string;
}

export function TeacherCoursesSection({
  messages,
  coursesData,
  coursesLoadError,
  onRetryCourses,
  onCourseCreated,
  apiBaseUrl,
}: TeacherCoursesSectionProps): React.JSX.Element {
  const copy = messages.teacherCourses;
  const yearOptions = useMemo(() => buildAcademicYearOptions(), []);

  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [offeringSelection, setOfferingSelection] = useState<string | null>(
    null,
  );
  const [formValues, setFormValues] = useState<
    Omit<CourseDraftFormValues, 'subjectOfferingId'>
  >({
    academicYear: yearOptions[0] ?? '',
    title: '',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<CourseFormFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [createdCourse, setCreatedCourse] = useState<TeacherCourse | null>(
    null,
  );

  const permittedOfferings = useMemo(
    () => coursesData?.permittedOfferings ?? [],
    [coursesData],
  );
  const courses = coursesData?.courses ?? [];
  const hasPermittedOfferings = permittedOfferings.length > 0;

  const effectiveOfferingId =
    offeringSelection === null
      ? (permittedOfferings[0]?.id ?? '')
      : offeringSelection === '' ||
          permittedOfferings.some((item) => item.id === offeringSelection)
        ? offeringSelection
        : (permittedOfferings[0]?.id ?? '');

  const effectiveValues: CourseDraftFormValues = {
    subjectOfferingId: effectiveOfferingId,
    academicYear: formValues.academicYear || yearOptions[0] || '',
    title: formValues.title,
    description: formValues.description,
  };

  const resetCreateForm = () => {
    setOfferingSelection(null);
    setFormValues({
      academicYear: yearOptions[0] ?? '',
      title: '',
      description: '',
    });
    setFieldErrors({});
    setFormError(null);
  };

  const handleToggleForm = () => {
    setCreatedCourse(null);
    if (createFormOpen) {
      setCreateFormOpen(false);
      setFieldErrors({});
      setFormError(null);
      return;
    }
    resetCreateForm();
    setCreateFormOpen(true);
  };

  const handleFieldChange = (field: CourseFormFieldKey, value: string) => {
    if (field === 'subjectOfferingId') {
      setOfferingSelection(value);
    } else {
      setFormValues((prev) => ({ ...prev, [field]: value }));
    }
    setFieldErrors((prev) => clearCourseFieldError(prev, field));
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setCreatedCourse(null);

    const validated = validateCourseDraftForm(
      createCourseDraftInputSchema,
      effectiveValues,
      copy.errors,
      copy.errors.createFailed,
    );

    if (!validated.ok) {
      setFieldErrors(validated.fieldErrors);
      setFormError(validated.formError);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await createTeacherCourseDraft(validated.data, {
        baseUrl: apiBaseUrl,
      });

      if (!result.ok) {
        const mapped = mapCourseMutationError(
          result,
          copy.errors,
          copy.errors.createFailed,
        );
        setFieldErrors(mapped.fieldErrors);
        setFormError(mapped.formError);
        return;
      }

      onCourseCreated(result.data.course);
      setCreatedCourse(result.data.course);
      setCreateFormOpen(false);
      resetCreateForm();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="teacher-courses-heading"
      className="rounded-2xl border border-line bg-canvas p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="space-y-1">
          <h2
            id="teacher-courses-heading"
            className="flex items-center gap-2 text-xl font-extrabold"
          >
            <GraduationCap className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{copy.sectionHeading}</span>
          </h2>
          <p className="text-sm font-bold text-muted">{copy.sectionSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="ink">
            {copy.coursesCountLabel}:{' '}
            <bdi dir="ltr" className="tabular-nums">
              {courses.length}
            </bdi>
          </Badge>
          {coursesData ? (
            <Badge
              variant={
                coursesData.approvedCoursesCount >=
                COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD
                  ? 'accent'
                  : 'default'
              }
            >
              {copy.moderation.progressLabel}:{' '}
              <bdi dir="ltr" className="tabular-nums">
                {coursesData.approvedCoursesCount}{' '}
                {copy.moderation.progressDivider}{' '}
                {COURSE_AUTO_PUBLISH_APPROVAL_THRESHOLD}
              </bdi>
            </Badge>
          ) : null}
          {coursesData && hasPermittedOfferings ? (
            <Button
              type="button"
              size="sm"
              variant={createFormOpen ? 'outline' : 'default'}
              onClick={handleToggleForm}
            >
              <BookPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {createFormOpen
                  ? copy.closeCreateFormCta
                  : copy.openCreateFormCta}
              </span>
            </Button>
          ) : null}
        </div>
      </div>

      {coursesLoadError ? (
        <div className="mt-4 space-y-3 rounded-2xl border border-transparent bg-tint p-4 text-accent">
          <p role="alert" className="text-sm font-bold">
            {copy.errors.loadError}
          </p>
          <Button size="sm" variant="inverted" onClick={onRetryCourses}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {createdCourse ? (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-subtle p-4"
        >
          <div className="space-y-1">
            <p className="text-sm font-extrabold text-ink">
              {copy.notices.createdSuccess}
            </p>
            <p className="text-sm font-semibold text-muted">
              {createdCourse.title} —{' '}
              <bdi dir="ltr" className="tabular-nums font-mono font-bold">
                {createdCourse.academicYear}
              </bdi>
            </p>
          </div>
          <Link
            href={`/teacher/courses/${createdCourse.id}`}
            className={buttonVariants({ variant: 'default', size: 'sm' })}
          >
            <FilePenLine className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.openCreatedCourseCta}</span>
          </Link>
        </div>
      ) : null}

      {coursesData && !hasPermittedOfferings ? (
        <div className="mt-4 space-y-1 rounded-2xl border border-line bg-subtle p-4">
          <h3 className="text-sm font-extrabold text-ink">
            {copy.noPermittedOfferingsTitle}
          </h3>
          <p className="text-sm font-medium text-muted">
            {copy.noPermittedOfferingsBody}
          </p>
        </div>
      ) : null}

      {createFormOpen && hasPermittedOfferings ? (
        <form
          noValidate
          onSubmit={(e) => void handleSubmit(e)}
          className="mt-5 space-y-4 rounded-2xl border border-line bg-subtle p-4 sm:p-5"
        >
          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-ink">
              {copy.createFormHeading}
            </h3>
            <p className="text-sm font-medium text-muted">
              {copy.createFormSubtitle}
            </p>
          </div>

          {formError ? (
            <p
              role="alert"
              className="rounded-xl bg-tint px-4 py-2.5 text-sm font-bold text-accent"
            >
              {formError}
            </p>
          ) : null}

          <CourseDraftFormFields
            idPrefix="create-course"
            copy={copy}
            permittedOfferings={permittedOfferings}
            academicYearOptions={yearOptions}
            values={effectiveValues}
            disabled={submitting}
            fieldErrors={fieldErrors}
            onFieldChange={handleFieldChange}
          />

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" disabled={submitting}>
              {submitting ? copy.creatingLabel : copy.createSubmitCta}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => {
                setCreateFormOpen(false);
                setFieldErrors({});
                setFormError(null);
              }}
            >
              {copy.cancelCreateCta}
            </Button>
          </div>
        </form>
      ) : null}

      {coursesData && !coursesLoadError ? (
        courses.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-line bg-subtle p-4 text-sm font-bold">
            {copy.emptyCourses}
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {courses.map((course) => {
              const updatedAt = formatLocalizedTimestamp(course.updatedAt);
              return (
                <li
                  key={course.id}
                  className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-line bg-subtle p-4"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-ink">
                        {course.title}
                      </h3>
                      <Badge
                        variant={COURSE_STATUS_BADGE_VARIANT[course.status]}
                      >
                        {copy.statuses[course.status]}
                      </Badge>
                    </div>

                    <p className="text-sm font-bold text-ink">
                      {course.subjectOffering.subject.nameAr} ·{' '}
                      {course.subjectOffering.grade.nameAr} ·{' '}
                      {course.subjectOffering.track.nameAr}
                    </p>

                    {course.description ? (
                      <p className="text-sm font-medium text-muted">
                        {course.description}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-muted">
                      <span>
                        {copy.academicYearLabel}:{' '}
                        <bdi
                          dir="ltr"
                          className="tabular-nums font-mono font-bold text-ink"
                        >
                          {course.academicYear}
                        </bdi>
                      </span>
                      {updatedAt ? (
                        <span>
                          {copy.updatedAtLabel}:{' '}
                          <bdi
                            dir="ltr"
                            className="tabular-nums font-mono font-bold"
                          >
                            {updatedAt}
                          </bdi>
                        </span>
                      ) : null}
                    </div>

                    {course.status === 'REJECTED' && course.rejectionReason ? (
                      <p className="rounded-lg bg-tint px-3 py-1.5 text-xs font-bold text-accent">
                        {copy.moderation.rejectionReasonLabel}:{' '}
                        {course.rejectionReason}
                      </p>
                    ) : null}

                    {course.status === 'UNPUBLISHED' &&
                    course.unpublishedByRole === 'ADMIN' ? (
                      <p className="rounded-lg bg-tint px-3 py-1.5 text-xs font-bold text-accent">
                        {copy.moderation.adminUnpublishedNotice}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {course.status === 'PUBLISHED' ? (
                      <Link
                        href={`/courses/${course.id}`}
                        className={buttonVariants({
                          variant: 'default',
                          size: 'sm',
                        })}
                      >
                        <ExternalLink
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{copy.moderation.viewPublicPageCta}</span>
                      </Link>
                    ) : null}
                    <Link
                      href={`/teacher/courses/${course.id}`}
                      className={buttonVariants({
                        variant: 'outline',
                        size: 'sm',
                      })}
                    >
                      <FilePenLine
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{copy.openForEditCta}</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : null}
    </section>
  );
}
