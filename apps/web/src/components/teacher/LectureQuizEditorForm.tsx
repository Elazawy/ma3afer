'use client';

import { useCallback, useState, type FormEvent } from 'react';
import {
  MAX_MCQ_OPTIONS,
  MAX_QUIZ_QUESTIONS,
  MIN_MCQ_OPTIONS,
  type QuizQuestionType,
  type SaveLectureQuizItemInput,
} from '@ma3afer/shared';
import {
  ArrowDown,
  ArrowUp,
  ClipboardCheck,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { QuizRichText } from '@/components/quiz/QuizRichText';
import { Button } from '@/components/ui/button';
import { containsMathFormula } from '@/lib/math/latex-parser';
import { QuizImageField, type UploadQuizImageHandler } from './QuizImageField';
import {
  createInitialQuizFormDraft,
  createMcqOptionDraft,
  createMcqQuestionDraft,
  createTrueFalseQuestionDraft,
  switchQuestionDraftType,
  validateQuizFormDraft,
  type QuizFormDraft,
  type QuizFormValidationErrors,
  type QuizOutlineCopy,
  type QuizQuestionDraft,
} from './lecture-quiz-helpers';

interface LectureQuizEditorFormProps {
  mode: 'create' | 'edit';
  idPrefix: string;
  initialDraft?: QuizFormDraft;
  disabled: boolean;
  copy: QuizOutlineCopy;
  onUploadImage: UploadQuizImageHandler;
  onSubmitPayload: (
    payload: SaveLectureQuizItemInput,
  ) => Promise<string | null>;
  onCancel: () => void;
}

export function LectureQuizEditorForm({
  mode,
  idPrefix,
  initialDraft,
  disabled,
  copy,
  onUploadImage,
  onSubmitPayload,
  onCancel,
}: LectureQuizEditorFormProps): React.JSX.Element {
  const [draft, setDraft] = useState<QuizFormDraft>(
    () => initialDraft ?? createInitialQuizFormDraft(),
  );
  const [submitting, setSubmitting] = useState(false);
  const [uploadingFields, setUploadingFields] = useState<Record<string, true>>(
    {},
  );
  const [errors, setErrors] = useState<QuizFormValidationErrors>({
    byQuestionId: {},
  });
  const [formError, setFormError] = useState<string | null>(null);

  const hasUploadingImages = Object.keys(uploadingFields).length > 0;
  const isDisabled = disabled || submitting;
  const heading =
    mode === 'create' ? copy.addQuizHeading : copy.editQuizHeading;
  const submitLabel =
    mode === 'create' ? copy.saveQuizCta : copy.saveQuizChangesCta;

  const titleInputId = `${idPrefix}-title`;
  const passingInputId = `${idPrefix}-passing`;
  const timeLimitInputId = `${idPrefix}-time-limit`;

  const clearFeedback = () => {
    setErrors({ byQuestionId: {} });
    setFormError(null);
  };

  const handleImageUploadingChange = useCallback(
    (fieldKey: string, uploading: boolean) => {
      setUploadingFields((prev) => {
        if (uploading) {
          if (prev[fieldKey]) {
            return prev;
          }
          return { ...prev, [fieldKey]: true };
        }
        if (!prev[fieldKey]) {
          return prev;
        }
        const next = { ...prev };
        delete next[fieldKey];
        return next;
      });
    },
    [],
  );

  const updateQuestion = (
    localId: string,
    updater: (question: QuizQuestionDraft) => QuizQuestionDraft,
  ) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.localId === localId ? updater(q) : q,
      ),
    }));
    clearFeedback();
  };

  const handleMoveQuestion = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= draft.questions.length) {
      return;
    }
    setDraft((prev) => {
      const next = [...prev.questions];
      const current = next[index];
      const target = next[targetIndex];
      if (!current || !target) {
        return prev;
      }
      next[index] = target;
      next[targetIndex] = current;
      return { ...prev, questions: next };
    });
    clearFeedback();
  };

  const handleRemoveQuestion = (localId: string) => {
    if (draft.questions.length <= 1) {
      return;
    }
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.filter((q) => q.localId !== localId),
    }));
    clearFeedback();
  };

  const handleSelectCorrectOption = (
    questionLocalId: string,
    optionLocalId: string,
  ) => {
    updateQuestion(questionLocalId, (q) => ({
      ...q,
      options: q.options.map((opt) => ({
        ...opt,
        isCorrect: opt.localId === optionLocalId,
      })),
    }));
  };

  const handleAddQuestion = (type: QuizQuestionType) => {
    if (draft.questions.length >= MAX_QUIZ_QUESTIONS) {
      return;
    }
    const nextQuestion =
      type === 'TRUE_FALSE'
        ? createTrueFalseQuestionDraft(copy)
        : createMcqQuestionDraft();
    setDraft((prev) => ({
      ...prev,
      questions: [...prev.questions, nextQuestion],
    }));
    clearFeedback();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDisabled) {
      return;
    }
    if (hasUploadingImages) {
      setFormError(copy.errors.imageUploadInProgress);
      return;
    }

    clearFeedback();
    const validation = validateQuizFormDraft(draft, copy);
    if (!validation.ok) {
      setErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    try {
      const serverError = await onSubmitPayload(validation.data);
      if (serverError) {
        setFormError(serverError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      noValidate
      aria-label={heading}
      aria-busy={submitting}
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-xl border border-line bg-canvas p-3.5 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <h5 className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
          <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{heading}</span>
        </h5>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isDisabled}
          onClick={onCancel}
        >
          <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{copy.cancelCta}</span>
        </Button>
      </div>

      <div>
        <label
          htmlFor={titleInputId}
          className="mb-1 block text-xs font-semibold text-muted"
        >
          {copy.titleLabel}
        </label>
        <input
          id={titleInputId}
          type="text"
          value={draft.title}
          disabled={isDisabled}
          placeholder={copy.titlePlaceholder}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? `${titleInputId}-error` : undefined}
          onChange={(e) => {
            setDraft((prev) => ({ ...prev, title: e.target.value }));
            clearFeedback();
          }}
          className="studio-field text-sm disabled:opacity-60"
        />
        {errors.title ? (
          <p
            id={`${titleInputId}-error`}
            role="alert"
            className="mt-1 text-xs font-bold text-accent"
          >
            {errors.title}
          </p>
        ) : null}
      </div>

      <fieldset className="space-y-3 rounded-xl border border-line bg-subtle p-3">
        <legend className="px-1.5 text-xs font-extrabold text-ink">
          {copy.settingsHeading}
        </legend>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor={passingInputId}
              className="mb-1 block text-xs font-semibold text-muted"
            >
              {copy.passingScoreLabel}
            </label>
            <input
              id={passingInputId}
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={draft.passingScoreInput}
              disabled={isDisabled}
              aria-invalid={Boolean(errors.passingScore)}
              aria-describedby={
                errors.passingScore
                  ? `${passingInputId}-error`
                  : `${passingInputId}-hint`
              }
              onChange={(e) => {
                setDraft((prev) => ({
                  ...prev,
                  passingScoreInput: e.target.value,
                }));
                clearFeedback();
              }}
              className="studio-field tabular-nums font-mono text-sm disabled:opacity-60"
            />
            <p
              id={`${passingInputId}-hint`}
              className="mt-1 text-xs font-medium text-muted"
            >
              {copy.passingScoreHint}
            </p>
            {errors.passingScore ? (
              <p
                id={`${passingInputId}-error`}
                role="alert"
                className="mt-1 text-xs font-bold text-accent"
              >
                {errors.passingScore}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor={timeLimitInputId}
              className="mb-1 block text-xs font-semibold text-muted"
            >
              {copy.timeLimitLabel}
            </label>
            <input
              id={timeLimitInputId}
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={draft.timeLimitInput}
              disabled={isDisabled}
              placeholder={copy.timeLimitPlaceholder}
              aria-invalid={Boolean(errors.timeLimit)}
              aria-describedby={
                errors.timeLimit
                  ? `${timeLimitInputId}-error`
                  : `${timeLimitInputId}-hint`
              }
              onChange={(e) => {
                setDraft((prev) => ({
                  ...prev,
                  timeLimitInput: e.target.value,
                }));
                clearFeedback();
              }}
              className="studio-field tabular-nums font-mono text-sm disabled:opacity-60"
            />
            <p
              id={`${timeLimitInputId}-hint`}
              className="mt-1 text-xs font-medium text-muted"
            >
              {copy.timeLimitHint}
            </p>
            {errors.timeLimit ? (
              <p
                id={`${timeLimitInputId}-error`}
                role="alert"
                className="mt-1 text-xs font-bold text-accent"
              >
                {errors.timeLimit}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="flex min-h-11 items-center gap-2.5 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-bold text-ink">
            <input
              type="checkbox"
              checked={draft.shuffleQuestions}
              disabled={isDisabled}
              onChange={(e) => {
                setDraft((prev) => ({
                  ...prev,
                  shuffleQuestions: e.target.checked,
                }));
                clearFeedback();
              }}
              className="h-4 w-4 shrink-0"
            />
            <span>{copy.shuffleQuestionsLabel}</span>
          </label>

          <label className="flex min-h-11 items-center gap-2.5 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-bold text-ink">
            <input
              type="checkbox"
              checked={draft.shuffleOptions}
              disabled={isDisabled}
              onChange={(e) => {
                setDraft((prev) => ({
                  ...prev,
                  shuffleOptions: e.target.checked,
                }));
                clearFeedback();
              }}
              className="h-4 w-4 shrink-0"
            />
            <span>{copy.shuffleOptionsLabel}</span>
          </label>
        </div>
      </fieldset>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h6 className="text-xs font-extrabold text-ink">
            {copy.questionsHeading} (
            <bdi dir="ltr" className="tabular-nums font-mono">
              {draft.questions.length}
            </bdi>
            )
          </h6>
          {errors.questions ? (
            <p role="alert" className="text-xs font-bold text-accent">
              {errors.questions}
            </p>
          ) : null}
        </div>

        {draft.questions.map((question, qIndex) => {
          const qError = errors.byQuestionId[question.localId];
          const typeSelectId = `${idPrefix}-q-${question.localId}-type`;
          const promptTextareaId = `${idPrefix}-q-${question.localId}-prompt`;
          const questionImageInputId = `${idPrefix}-q-${question.localId}-image`;
          const radioGroupName = `${idPrefix}-correct-${question.localId}`;
          const questionNumberTitle = `${copy.questionNumberPrefix} ${qIndex + 1}`;
          const promptHasMath = containsMathFormula(question.prompt);

          return (
            <fieldset
              key={question.localId}
              aria-label={questionNumberTitle}
              className="space-y-3 rounded-xl border border-line bg-subtle p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-ink">
                  {copy.questionNumberPrefix}{' '}
                  <bdi dir="ltr" className="tabular-nums font-mono">
                    {qIndex + 1}
                  </bdi>
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isDisabled || qIndex === 0}
                    aria-label={`${copy.moveQuestionUpLabel}: ${questionNumberTitle}`}
                    onClick={() => handleMoveQuestion(qIndex, 'up')}
                  >
                    <ArrowUp
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={
                      isDisabled || qIndex === draft.questions.length - 1
                    }
                    aria-label={`${copy.moveQuestionDownLabel}: ${questionNumberTitle}`}
                    onClick={() => handleMoveQuestion(qIndex, 'down')}
                  >
                    <ArrowDown
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  </Button>
                  {draft.questions.length > 1 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isDisabled}
                      aria-label={`${copy.removeQuestionCta}: ${questionNumberTitle}`}
                      onClick={() => handleRemoveQuestion(question.localId)}
                    >
                      <Trash2
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    </Button>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor={typeSelectId}
                    className="mb-1 block text-xs font-semibold text-muted"
                  >
                    {copy.questionTypeLabel}
                  </label>
                  <select
                    id={typeSelectId}
                    value={question.type}
                    disabled={isDisabled}
                    onChange={(e) => {
                      const nextType = e.target.value as QuizQuestionType;
                      updateQuestion(question.localId, (q) =>
                        switchQuestionDraftType(q, nextType, copy),
                      );
                    }}
                    className="studio-field text-sm disabled:opacity-60"
                  >
                    <option value="MCQ">{copy.questionTypes.MCQ}</option>
                    <option value="TRUE_FALSE">
                      {copy.questionTypes.TRUE_FALSE}
                    </option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={promptTextareaId}
                    className="mb-1 block text-xs font-semibold text-muted"
                  >
                    {copy.promptLabel}
                  </label>
                  <textarea
                    id={promptTextareaId}
                    rows={2}
                    value={question.prompt}
                    disabled={isDisabled}
                    placeholder={copy.promptPlaceholder}
                    aria-invalid={Boolean(qError?.prompt)}
                    aria-describedby={
                      qError?.prompt
                        ? `${promptTextareaId}-error`
                        : `${promptTextareaId}-hint`
                    }
                    onChange={(e) =>
                      updateQuestion(question.localId, (q) => ({
                        ...q,
                        prompt: e.target.value,
                      }))
                    }
                    className="studio-field text-sm disabled:opacity-60"
                  />
                  <p
                    id={`${promptTextareaId}-hint`}
                    className="mt-1 text-xs font-medium text-muted"
                  >
                    {copy.latexHint}
                  </p>
                  {promptHasMath ? (
                    <div
                      dir="rtl"
                      className="mt-2 rounded-lg border border-line bg-canvas p-2.5"
                    >
                      <p className="mb-1 text-[11px] font-bold text-muted">
                        {copy.liveMathPreviewLabel}
                      </p>
                      <QuizRichText
                        text={question.prompt}
                        className="block text-sm font-bold text-ink"
                      />
                    </div>
                  ) : null}
                  {qError?.prompt ? (
                    <p
                      id={`${promptTextareaId}-error`}
                      role="alert"
                      className="mt-1 text-xs font-bold text-accent"
                    >
                      {qError.prompt}
                    </p>
                  ) : null}
                </div>
              </div>

              <QuizImageField
                inputId={questionImageInputId}
                label={`${copy.questionImageLabel} - ${questionNumberTitle}`}
                altText={`${copy.questionImageAltPrefix} ${qIndex + 1}`}
                image={question.image}
                disabled={isDisabled}
                copy={copy}
                onUploadImage={onUploadImage}
                onImageChange={(image) =>
                  updateQuestion(question.localId, (q) => ({ ...q, image }))
                }
                onUploadingChange={handleImageUploadingChange}
              />

              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted">
                  {copy.optionsHeading}
                </p>

                {question.type === 'TRUE_FALSE' ? (
                  <div className="grid grid-cols-2 gap-2">
                    {question.options.map((option, oIndex) => {
                      const tfLabel =
                        option.text.trim() ||
                        (oIndex === 0
                          ? copy.trueOptionLabel
                          : copy.falseOptionLabel);
                      return (
                        <label
                          key={option.localId}
                          className={
                            option.isCorrect
                              ? 'flex min-h-11 items-center gap-2.5 rounded-xl border border-accent bg-tint px-3 py-2 text-xs font-extrabold text-accent'
                              : 'flex min-h-11 items-center gap-2.5 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-bold text-ink'
                          }
                        >
                          <input
                            type="radio"
                            name={radioGroupName}
                            checked={option.isCorrect}
                            disabled={isDisabled}
                            onChange={() =>
                              handleSelectCorrectOption(
                                question.localId,
                                option.localId,
                              )
                            }
                            className="h-4 w-4 shrink-0"
                          />
                          <span>{tfLabel}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {question.options.map((option, oIndex) => {
                      const optionTextError =
                        qError?.optionTexts[option.localId];
                      const letter =
                        copy.optionLetters[oIndex] ?? String(oIndex + 1);
                      const optionTextLabel = `${copy.optionTextLabel} ${oIndex + 1}`;
                      const optionInputId = `${idPrefix}-q-${question.localId}-opt-${option.localId}`;
                      const optionImageInputId = `${optionInputId}-image`;
                      const optionErrorId = `${optionInputId}-error`;
                      const optionHasMath = containsMathFormula(option.text);
                      return (
                        <div key={option.localId} className="space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              aria-hidden="true"
                              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-[11px] font-extrabold text-ink"
                            >
                              {letter}
                            </span>
                            <label
                              htmlFor={optionInputId}
                              className="text-xs font-semibold text-muted"
                            >
                              {optionTextLabel}
                            </label>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={radioGroupName}
                              checked={option.isCorrect}
                              disabled={isDisabled}
                              aria-label={`${copy.selectCorrectOptionLabel}: ${optionTextLabel}`}
                              onChange={() =>
                                handleSelectCorrectOption(
                                  question.localId,
                                  option.localId,
                                )
                              }
                              className="h-4 w-4 shrink-0"
                            />
                            <input
                              id={optionInputId}
                              type="text"
                              value={option.text}
                              disabled={isDisabled}
                              placeholder={copy.optionPlaceholder}
                              aria-invalid={Boolean(optionTextError)}
                              aria-describedby={
                                optionTextError ? optionErrorId : undefined
                              }
                              onChange={(e) =>
                                updateQuestion(question.localId, (q) => ({
                                  ...q,
                                  options: q.options.map((opt) =>
                                    opt.localId === option.localId
                                      ? { ...opt, text: e.target.value }
                                      : opt,
                                  ),
                                }))
                              }
                              className="studio-field text-sm disabled:opacity-60"
                            />
                            {question.options.length > MIN_MCQ_OPTIONS ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isDisabled}
                                aria-label={`${copy.removeOptionCta} ${oIndex + 1}`}
                                onClick={() =>
                                  updateQuestion(question.localId, (q) => ({
                                    ...q,
                                    options: q.options.filter(
                                      (opt) => opt.localId !== option.localId,
                                    ),
                                  }))
                                }
                              >
                                <Trash2
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              </Button>
                            ) : null}
                          </div>
                          {optionHasMath ? (
                            <div
                              dir="rtl"
                              className="rounded-lg border border-line bg-canvas px-2.5 py-1.5"
                            >
                              <QuizRichText
                                text={option.text}
                                className="block text-xs font-semibold text-ink"
                              />
                            </div>
                          ) : null}
                          <QuizImageField
                            inputId={optionImageInputId}
                            label={`${copy.optionImageLabel} ${oIndex + 1} - ${questionNumberTitle}`}
                            altText={`${copy.optionImageAltPrefix} ${oIndex + 1} - ${questionNumberTitle}`}
                            image={option.image}
                            disabled={isDisabled}
                            copy={copy}
                            onUploadImage={onUploadImage}
                            onImageChange={(image) =>
                              updateQuestion(question.localId, (q) => ({
                                ...q,
                                options: q.options.map((opt) =>
                                  opt.localId === option.localId
                                    ? { ...opt, image }
                                    : opt,
                                ),
                              }))
                            }
                            onUploadingChange={handleImageUploadingChange}
                          />
                          {optionTextError ? (
                            <p
                              id={optionErrorId}
                              role="alert"
                              className="text-xs font-bold text-accent"
                            >
                              {optionTextError}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}

                    {question.options.length < MAX_MCQ_OPTIONS ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isDisabled}
                        onClick={() =>
                          updateQuestion(question.localId, (q) => ({
                            ...q,
                            options: [...q.options, createMcqOptionDraft()],
                          }))
                        }
                      >
                        <Plus
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{copy.addOptionCta}</span>
                      </Button>
                    ) : null}
                  </div>
                )}

                {qError?.options ? (
                  <p role="alert" className="text-xs font-bold text-accent">
                    {qError.options}
                  </p>
                ) : null}
              </div>
            </fieldset>
          );
        })}
      </div>

      {formError ? (
        <p
          role="alert"
          className="rounded-lg bg-tint px-3 py-2 text-xs font-bold text-accent"
        >
          {formError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={
              isDisabled || draft.questions.length >= MAX_QUIZ_QUESTIONS
            }
            onClick={() => handleAddQuestion('MCQ')}
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.addMcqQuestionCta}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={
              isDisabled || draft.questions.length >= MAX_QUIZ_QUESTIONS
            }
            onClick={() => handleAddQuestion('TRUE_FALSE')}
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.addTrueFalseQuestionCta}</span>
          </Button>
        </div>

        <Button
          type="submit"
          size="sm"
          disabled={isDisabled || hasUploadingImages}
        >
          <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{submitting ? copy.savingQuizLabel : submitLabel}</span>
        </Button>
      </div>
    </form>
  );
}
