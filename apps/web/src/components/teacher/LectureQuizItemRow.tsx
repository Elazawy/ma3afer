'use client';

import type {
  CourseLectureItem,
  LectureQuizDetail,
  SaveLectureQuizItemInput,
} from '@ma3afer/shared';
import { ClipboardCheck, Eye, Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  LectureItemOrderControls,
  type LectureItemOrderCopy,
} from './LectureItemOrderControls';
import { LectureQuizEditorForm } from './LectureQuizEditorForm';
import { LectureQuizPreviewPanel } from './LectureQuizPreviewPanel';
import type { UploadQuizImageHandler } from './QuizImageField';
import {
  createQuizFormDraftFromDetail,
  type QuizOutlineCopy,
} from './lecture-quiz-helpers';
import type { QuizLoadingAction } from './use-lecture-quiz-actions';

interface LectureQuizItemRowProps {
  item: CourseLectureItem;
  itemIndex: number;
  totalItems: number;
  isDraft: boolean;
  busy: boolean;
  reordering: boolean;
  loadingAction: QuizLoadingAction | null;
  activePreview: LectureQuizDetail | null;
  editingDetail: LectureQuizDetail | null;
  error: string | null;
  orderCopy: LectureItemOrderCopy;
  copy: QuizOutlineCopy;
  onMove: (direction: 'up' | 'down') => void;
  onTogglePreview: (itemId: string) => void;
  onClosePreview: () => void;
  onToggleEdit: (itemId: string) => void;
  onCancelEdit: () => void;
  onUploadImage: UploadQuizImageHandler;
  onSaveEdit: (
    itemId: string,
    payload: SaveLectureQuizItemInput,
  ) => Promise<string | null>;
}

export function LectureQuizItemRow({
  item,
  itemIndex,
  totalItems,
  isDraft,
  busy,
  reordering,
  loadingAction,
  activePreview,
  editingDetail,
  error,
  orderCopy,
  copy,
  onMove,
  onTogglePreview,
  onClosePreview,
  onToggleEdit,
  onCancelEdit,
  onUploadImage,
  onSaveEdit,
}: LectureQuizItemRowProps): React.JSX.Element {
  const quiz = item.quiz;
  const isPreviewOpen = activePreview !== null;
  const isEditing = editingDetail !== null;
  const isLoadingDetail = loadingAction !== null;

  return (
    <li
      data-lecture-item-id={item.id}
      className="rounded-xl border border-line bg-canvas p-3"
    >
      <span role="status" className="sr-only">
        {isLoadingDetail ? copy.loadingQuizLabel : ''}
      </span>

      <div
        aria-busy={isLoadingDetail}
        className="flex flex-wrap items-center justify-between gap-2.5"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            dir="ltr"
            className="tabular-nums font-mono text-xs font-bold text-muted"
          >
            {item.sortOrder}.
          </span>
          <ClipboardCheck
            className="h-4 w-4 shrink-0 text-muted"
            aria-hidden="true"
          />
          <bdi className="min-w-0 wrap-anywhere text-sm font-extrabold text-ink">
            {item.title}
          </bdi>
          <Badge variant="ink">{copy.typeBadge}</Badge>
          {quiz ? (
            <Badge variant="default">
              <span>
                <bdi dir="ltr" className="tabular-nums font-mono">
                  {quiz.questionCount}
                </bdi>{' '}
                {quiz.questionCount === 1
                  ? copy.singleQuestionUnit
                  : copy.pluralQuestionsUnit}
              </span>
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDraft && totalItems > 1 ? (
            <LectureItemOrderControls
              title={item.title}
              itemIndex={itemIndex}
              totalItems={totalItems}
              disabled={busy || reordering}
              moveUpLabel={orderCopy.moveItemUpLabel}
              moveDownLabel={orderCopy.moveItemDownLabel}
              onMoveUp={() => onMove('up')}
              onMoveDown={() => onMove('down')}
            />
          ) : null}

          {isDraft ? (
            <Button
              type="button"
              size="sm"
              variant={isEditing ? 'default' : 'outline'}
              disabled={busy || isLoadingDetail}
              aria-label={`${copy.editQuizCta}: ${item.title}`}
              onClick={() => onToggleEdit(item.id)}
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {loadingAction === 'edit'
                  ? copy.loadingQuizLabel
                  : isEditing
                    ? copy.closeEditQuizCta
                    : copy.editQuizCta}
              </span>
            </Button>
          ) : null}

          <Button
            type="button"
            size="sm"
            variant={isPreviewOpen ? 'outline' : 'default'}
            disabled={isLoadingDetail}
            aria-label={`${copy.previewCta}: ${item.title}`}
            onClick={() => onTogglePreview(item.id)}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {loadingAction === 'preview'
                ? copy.loadingQuizLabel
                : isPreviewOpen
                  ? copy.closePreviewCta
                  : copy.previewCta}
            </span>
          </Button>
        </div>
      </div>

      {quiz ? (
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-medium text-muted">
          <span>
            {copy.passingScoreLabel}:{' '}
            <bdi dir="ltr" className="tabular-nums font-mono">
              {quiz.passingScorePercent}%
            </bdi>
          </span>
          <span>
            {quiz.timeLimitMinutes === null ? (
              copy.noTimeLimitLabel
            ) : (
              <>
                <bdi dir="ltr" className="tabular-nums font-mono">
                  {quiz.timeLimitMinutes}
                </bdi>{' '}
                {copy.minutesUnit}
              </>
            )}
          </span>
          {quiz.shuffleQuestions ? (
            <span>{copy.shuffleQuestionsBadge}</span>
          ) : null}
          {quiz.shuffleOptions ? <span>{copy.shuffleOptionsBadge}</span> : null}
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mt-2 rounded-lg bg-tint px-2.5 py-1.5 text-xs font-bold text-accent"
        >
          {error}
        </p>
      ) : null}

      {activePreview ? (
        <LectureQuizPreviewPanel
          title={item.title}
          quiz={activePreview}
          copy={copy}
          onClose={onClosePreview}
        />
      ) : null}

      {isDraft && editingDetail ? (
        <div className="mt-3">
          <LectureQuizEditorForm
            key={`${item.id}-${editingDetail.updatedAt}`}
            mode="edit"
            idPrefix={`edit-quiz-${item.id}`}
            initialDraft={createQuizFormDraftFromDetail(item, editingDetail)}
            disabled={busy}
            copy={copy}
            onUploadImage={onUploadImage}
            onSubmitPayload={(payload) => onSaveEdit(item.id, payload)}
            onCancel={onCancelEdit}
          />
        </div>
      ) : null}
    </li>
  );
}
