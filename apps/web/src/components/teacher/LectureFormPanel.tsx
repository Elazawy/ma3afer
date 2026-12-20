'use client';

import { useState, type FormEvent } from 'react';
import {
  formatPiastersToEgpString,
  type CourseLecture,
  type CourseSection,
  type CreateSectionLectureInput,
  type UpdateSectionLectureInput,
} from '@ma3afer/shared';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CourseLectureMutationApiResult } from '@/lib/api/teacher-courses';
import { LectureFormFields } from './LectureFormFields';
import {
  mapOutlineMutationError,
  validateLectureEditForm,
  validateLectureForm,
  type CourseOutlineCopy,
  type LectureFormFieldErrors,
  type LectureFormValues,
} from './course-outline-helpers';

type LectureFormPanelProps =
  | {
      mode: 'create';
      idPrefix: string;
      heading: string;
      submitLabel: string;
      submittingLabel: string;
      copy: CourseOutlineCopy;
      minLecturePricePiasters: number;
      busy: boolean;
      className?: string;
      onSubmitPayload: (
        payload: CreateSectionLectureInput,
      ) => Promise<CourseLectureMutationApiResult>;
      onSuccess: (sections: CourseSection[]) => void;
      onMinPriceUpdated: (minPricePiasters: number) => void;
      onCancel: () => void;
      onInteractionStart: () => void;
    }
  | {
      mode: 'edit';
      existingLecture: CourseLecture;
      idPrefix: string;
      heading: string;
      submitLabel: string;
      submittingLabel: string;
      copy: CourseOutlineCopy;
      minLecturePricePiasters: number;
      busy: boolean;
      className?: string;
      onSubmitPayload: (
        payload: UpdateSectionLectureInput,
      ) => Promise<CourseLectureMutationApiResult>;
      onSuccess: (sections: CourseSection[]) => void;
      onMinPriceUpdated: (minPricePiasters: number) => void;
      onCancel: () => void;
      onInteractionStart: () => void;
    };

function buildInitialValues(props: LectureFormPanelProps): LectureFormValues {
  if (props.mode === 'create') {
    return { title: '', isFree: false, priceEgp: '' };
  }
  const { existingLecture } = props;
  return {
    title: existingLecture.title,
    isFree: existingLecture.isFree,
    priceEgp:
      existingLecture.pricePiasters !== null
        ? formatPiastersToEgpString(existingLecture.pricePiasters)
        : '',
  };
}

export function LectureFormPanel(
  props: LectureFormPanelProps,
): React.JSX.Element {
  const {
    idPrefix,
    heading,
    submitLabel,
    submittingLabel,
    copy,
    minLecturePricePiasters,
    busy,
    className = 'mt-3 space-y-4 rounded-xl border border-line bg-canvas p-4',
    onSuccess,
    onMinPriceUpdated,
    onCancel,
    onInteractionStart,
  } = props;

  const [values, setValues] = useState<LectureFormValues>(() =>
    buildInitialValues(props),
  );
  const quizzes =
    props.mode === 'edit'
      ? props.existingLecture.items.filter(
          (item) => item.type === 'QUIZ' && item.quiz,
        )
      : [];
  const [fieldErrors, setFieldErrors] = useState<LectureFormFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) {
      return;
    }

    onInteractionStart();
    setFieldErrors({});
    setFormError(null);

    let result: CourseLectureMutationApiResult;
    if (props.mode === 'edit') {
      const validated = validateLectureEditForm(
        values,
        props.existingLecture,
        minLecturePricePiasters,
        copy,
      );
      if (!validated.ok) {
        setFieldErrors(validated.fieldErrors);
        setFormError(validated.formError);
        return;
      }
      const gate = new FormData(event.currentTarget).get('quizGateItemId');
      result = await props.onSubmitPayload({
        ...validated.data,
        ...(typeof gate === 'string' &&
          gate !== (props.existingLecture.quizGateItemId ?? '') && {
            quizGateItemId: gate || null,
          }),
      });
    } else {
      const validated = validateLectureForm(
        values,
        minLecturePricePiasters,
        copy,
      );
      if (!validated.ok) {
        setFieldErrors(validated.fieldErrors);
        setFormError(validated.formError);
        return;
      }
      result = await props.onSubmitPayload(validated.data);
    }

    if (!result.ok) {
      const mapped = mapOutlineMutationError(
        result,
        minLecturePricePiasters,
        copy,
        { targetKind: 'lecture', isFree: values.isFree },
      );
      if (mapped.updatedMinPricePiasters !== undefined) {
        onMinPriceUpdated(mapped.updatedMinPricePiasters);
      }
      setFieldErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
      return;
    }

    onSuccess(result.data.sections);
  };

  return (
    <form
      noValidate
      onSubmit={(e) => void handleSubmit(e)}
      className={className}
    >
      <h4 className="text-sm font-extrabold text-ink">{heading}</h4>

      {formError ? (
        <p
          role="alert"
          className="rounded-xl bg-tint px-4 py-2.5 text-sm font-bold text-accent"
        >
          {formError}
        </p>
      ) : null}

      <LectureFormFields
        idPrefix={idPrefix}
        copy={copy}
        minLecturePricePiasters={minLecturePricePiasters}
        values={values}
        disabled={busy}
        fieldErrors={fieldErrors}
        onTitleChange={(title) => {
          setValues((prev) => ({ ...prev, title }));
          setFieldErrors((prev) => ({ ...prev, title: undefined }));
          setFormError(null);
        }}
        onIsFreeChange={(isFree) => {
          setValues((prev) => ({ ...prev, isFree }));
          setFieldErrors((prev) => ({ ...prev, pricePiasters: undefined }));
          setFormError(null);
        }}
        onPriceEgpChange={(priceEgp) => {
          setValues((prev) => ({ ...prev, priceEgp }));
          setFieldErrors((prev) => ({ ...prev, pricePiasters: undefined }));
          setFormError(null);
        }}
      />

      {props.mode === 'edit' && quizzes.length > 0 && (
        <label className="block space-y-1.5 text-sm font-semibold text-muted">
          <span>{copy.quizGateLabel}</span>
          <select
            className="studio-field"
            name="quizGateItemId"
            aria-invalid={!!fieldErrors.quizGateItemId}
            aria-describedby={
              fieldErrors.quizGateItemId ? idPrefix + '-gate-error' : undefined
            }
            onChange={() =>
              setFieldErrors((prev) => ({ ...prev, quizGateItemId: undefined }))
            }
            disabled={busy}
            defaultValue={props.existingLecture.quizGateItemId ?? ''}
          >
            <option value="">{copy.noQuizGate}</option>
            {quizzes.map((item) => (
              <option value={item.id} key={item.id}>
                {copy.quizGateOption
                  .replace('{percent}', String(item.quiz?.passingScorePercent))
                  .replace('{title}', () => item.title)}
              </option>
            ))}
          </select>
          {fieldErrors.quizGateItemId && (
            <span
              className="block text-accent"
              role="alert"
              id={idPrefix + '-gate-error'}
            >
              {fieldErrors.quizGateItemId}
            </span>
          )}
        </label>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{busy ? submittingLabel : submitLabel}</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={onCancel}
        >
          {copy.cancelCta}
        </Button>
      </div>
    </form>
  );
}
