'use client';

import { parseEgpInputToPiasters } from '@ma3afer/shared';
import {
  formatMinimumPriceDisplay,
  type CourseOutlineCopy,
  type LectureFormFieldErrors,
  type LectureFormValues,
} from './course-outline-helpers';

interface LectureFormFieldsProps {
  idPrefix: string;
  copy: CourseOutlineCopy;
  minLecturePricePiasters: number;
  values: LectureFormValues;
  disabled?: boolean;
  fieldErrors: LectureFormFieldErrors;
  onTitleChange: (title: string) => void;
  onIsFreeChange: (isFree: boolean) => void;
  onPriceEgpChange: (priceEgp: string) => void;
}

export function LectureFormFields({
  idPrefix,
  copy,
  minLecturePricePiasters,
  values,
  disabled = false,
  fieldErrors,
  onTitleChange,
  onIsFreeChange,
  onPriceEgpChange,
}: LectureFormFieldsProps): React.JSX.Element {
  const titleId = `${idPrefix}-title`;
  const priceId = `${idPrefix}-price`;
  const radioGroupName = `${idPrefix}-pricing-mode`;

  const parsedPreview = !values.isFree
    ? parseEgpInputToPiasters(values.priceEgp)
    : null;

  return (
    <div className="space-y-4">
      <div>
        <label
          htmlFor={titleId}
          className="mb-1.5 block text-sm font-semibold text-muted"
        >
          {copy.lectureTitleLabel}
        </label>
        <input
          id={titleId}
          type="text"
          value={values.title}
          disabled={disabled}
          placeholder={copy.lectureTitlePlaceholder}
          aria-invalid={Boolean(fieldErrors.title)}
          aria-describedby={fieldErrors.title ? `${titleId}-error` : undefined}
          onChange={(e) => onTitleChange(e.target.value)}
          className="studio-field disabled:opacity-60"
        />
        {fieldErrors.title ? (
          <p
            id={`${titleId}-error`}
            role="alert"
            className="mt-1.5 text-sm font-semibold text-accent"
          >
            {fieldErrors.title}
          </p>
        ) : null}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-muted">
          {copy.pricingModeLabel}
        </legend>
        <div className="flex flex-wrap gap-3">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2 text-sm font-bold text-ink">
            <input
              type="radio"
              name={radioGroupName}
              checked={!values.isFree}
              disabled={disabled}
              onChange={() => onIsFreeChange(false)}
            />
            <span>{copy.paidLectureOption}</span>
          </label>
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2 text-sm font-bold text-ink">
            <input
              type="radio"
              name={radioGroupName}
              checked={values.isFree}
              disabled={disabled}
              onChange={() => onIsFreeChange(true)}
            />
            <span>{copy.freePreviewOption}</span>
          </label>
        </div>
      </fieldset>

      {values.isFree ? (
        <p className="rounded-xl border border-line bg-subtle px-3.5 py-2.5 text-xs font-semibold text-muted">
          {copy.freePreviewHint}
        </p>
      ) : (
        <div>
          <label
            htmlFor={priceId}
            className="mb-1.5 block text-sm font-semibold text-muted"
          >
            {copy.priceEgpLabel}
          </label>
          <input
            id={priceId}
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={values.priceEgp}
            disabled={disabled}
            placeholder={copy.priceEgpPlaceholder}
            aria-invalid={Boolean(fieldErrors.pricePiasters)}
            aria-describedby={
              fieldErrors.pricePiasters ? `${priceId}-error` : `${priceId}-hint`
            }
            onChange={(e) => onPriceEgpChange(e.target.value)}
            className="studio-field font-mono tabular-nums disabled:opacity-60"
          />
          <p id={`${priceId}-hint`} className="mt-1.5 text-xs text-muted">
            {copy.priceMinimumHintPrefix}{' '}
            <bdi
              dir="ltr"
              className="tabular-nums font-mono font-bold text-ink"
            >
              {formatMinimumPriceDisplay(
                minLecturePricePiasters,
                copy.currencyUnit,
                copy.piasterUnit,
              )}
            </bdi>
          </p>
          {parsedPreview?.ok ? (
            <p className="mt-1 text-xs font-semibold text-muted">
              {copy.pricePiastersPreviewLabel}{' '}
              <bdi
                dir="ltr"
                className="tabular-nums font-mono font-bold text-ink"
              >
                {`${parsedPreview.piasters} ${copy.piasterUnit}`}
              </bdi>
            </p>
          ) : null}
          {fieldErrors.pricePiasters ? (
            <p
              id={`${priceId}-error`}
              role="alert"
              className="mt-1.5 text-sm font-semibold text-accent"
            >
              {fieldErrors.pricePiasters}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
