'use client';

import type { PermittedSubjectOfferingItem } from '@ma3afer/shared';
import type { AppMessages } from '@/i18n';
import {
  formatOfferingOptionLabel,
  groupOfferingsByGrade,
  type CourseFormFieldErrors,
  type CourseFormFieldKey,
} from './course-form-helpers';

interface CourseDraftFormFieldsProps {
  idPrefix: string;
  copy: AppMessages['teacherCourses'];
  permittedOfferings: readonly PermittedSubjectOfferingItem[];
  extraArchivedOffering?: PermittedSubjectOfferingItem | null;
  academicYearOptions: readonly string[];
  subjectOfferingId: string;
  academicYear: string;
  title: string;
  description: string;
  disabled?: boolean;
  fieldErrors: CourseFormFieldErrors;
  onFieldChange: (field: CourseFormFieldKey, value: string) => void;
}

export function CourseDraftFormFields({
  idPrefix,
  copy,
  permittedOfferings,
  extraArchivedOffering = null,
  academicYearOptions,
  subjectOfferingId,
  academicYear,
  title,
  description,
  disabled = false,
  fieldErrors,
  onFieldChange,
}: CourseDraftFormFieldsProps): React.JSX.Element {
  const offeringGroups = groupOfferingsByGrade(permittedOfferings);

  const offeringFieldId = `${idPrefix}-offering`;
  const yearFieldId = `${idPrefix}-academic-year`;
  const titleFieldId = `${idPrefix}-title`;
  const descriptionFieldId = `${idPrefix}-description`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor={offeringFieldId}
            className="mb-1.5 block text-sm font-semibold text-muted"
          >
            {copy.offeringLabel}
          </label>
          <select
            id={offeringFieldId}
            value={subjectOfferingId}
            disabled={disabled}
            aria-invalid={Boolean(fieldErrors.subjectOfferingId)}
            aria-describedby={
              fieldErrors.subjectOfferingId
                ? `${offeringFieldId}-error`
                : undefined
            }
            onChange={(e) => onFieldChange('subjectOfferingId', e.target.value)}
            className="studio-field disabled:opacity-60"
          >
            <option value="">{copy.selectOfferingPlaceholder}</option>
            {extraArchivedOffering ? (
              <option value={extraArchivedOffering.id}>
                {`${extraArchivedOffering.grade.nameAr} — ${formatOfferingOptionLabel(extraArchivedOffering, copy.systemLabels)} (${copy.editor.revokedOfferingTag})`}
              </option>
            ) : null}
            {offeringGroups.map((group) => (
              <optgroup key={group.gradeId} label={group.gradeNameAr}>
                {group.offerings.map((offering) => (
                  <option key={offering.id} value={offering.id}>
                    {formatOfferingOptionLabel(offering, copy.systemLabels)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {fieldErrors.subjectOfferingId ? (
            <p
              id={`${offeringFieldId}-error`}
              role="alert"
              className="mt-1.5 text-sm font-semibold text-accent"
            >
              {fieldErrors.subjectOfferingId}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor={yearFieldId}
            className="mb-1.5 block text-sm font-semibold text-muted"
          >
            {copy.academicYearLabel}
          </label>
          <select
            id={yearFieldId}
            dir="ltr"
            value={academicYear}
            disabled={disabled}
            aria-invalid={Boolean(fieldErrors.academicYear)}
            aria-describedby={
              fieldErrors.academicYear ? `${yearFieldId}-error` : undefined
            }
            onChange={(e) => onFieldChange('academicYear', e.target.value)}
            className="studio-field font-mono tabular-nums disabled:opacity-60"
          >
            {academicYearOptions.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          {fieldErrors.academicYear ? (
            <p
              id={`${yearFieldId}-error`}
              role="alert"
              className="mt-1.5 text-sm font-semibold text-accent"
            >
              {fieldErrors.academicYear}
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <label
          htmlFor={titleFieldId}
          className="mb-1.5 block text-sm font-semibold text-muted"
        >
          {copy.titleLabel}
        </label>
        <input
          id={titleFieldId}
          type="text"
          value={title}
          disabled={disabled}
          placeholder={copy.titlePlaceholder}
          aria-invalid={Boolean(fieldErrors.title)}
          aria-describedby={
            fieldErrors.title ? `${titleFieldId}-error` : undefined
          }
          onChange={(e) => onFieldChange('title', e.target.value)}
          className="studio-field disabled:opacity-60"
        />
        {fieldErrors.title ? (
          <p
            id={`${titleFieldId}-error`}
            role="alert"
            className="mt-1.5 text-sm font-semibold text-accent"
          >
            {fieldErrors.title}
          </p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor={descriptionFieldId}
          className="mb-1.5 block text-sm font-semibold text-muted"
        >
          {copy.descriptionLabel}
        </label>
        <textarea
          id={descriptionFieldId}
          rows={3}
          value={description}
          disabled={disabled}
          placeholder={copy.descriptionPlaceholder}
          aria-invalid={Boolean(fieldErrors.description)}
          aria-describedby={
            fieldErrors.description
              ? `${descriptionFieldId}-error`
              : `${descriptionFieldId}-hint`
          }
          onChange={(e) => onFieldChange('description', e.target.value)}
          className="studio-field disabled:opacity-60"
        />
        <p
          id={`${descriptionFieldId}-hint`}
          className="mt-1 text-xs text-muted"
        >
          {copy.descriptionHint}
        </p>
        {fieldErrors.description ? (
          <p
            id={`${descriptionFieldId}-error`}
            role="alert"
            className="mt-1.5 text-sm font-semibold text-accent"
          >
            {fieldErrors.description}
          </p>
        ) : null}
      </div>
    </div>
  );
}
