'use client';

import { useState, type FormEvent } from 'react';
import {
  sectionTitleSchema,
  type CourseLecture,
  type CourseSection,
  type CreateSectionLectureInput,
  type UpdateSectionLectureInput,
} from '@ma3afer/shared';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Film,
  MessagesSquare,
  Pencil,
  Plus,
  Save,
  X,
} from 'lucide-react';
import type { AppMessages } from '@/i18n';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type {
  CourseLectureMutationApiResult,
  CourseSectionMutationApiResult,
} from '@/lib/api/teacher-courses';
import { LectureQuestions } from '@/components/LectureQuestions';
import { LectureVideoViewCounts } from './LectureVideoViewCounts';
import { LectureFormPanel } from './LectureFormPanel';
import { LectureItemsPanel } from './LectureItemsPanel';
import {
  formatLecturePriceDisplay,
  mapOutlineMutationError,
  type CourseOutlineCopy,
} from './course-outline-helpers';

interface CourseSectionCardProps {
  courseId: string;
  apiBaseUrl?: string;
  section: CourseSection;
  sectionIndex: number;
  totalSections: number;
  isDraft: boolean;
  canAddOutlineContent?: boolean;
  busy: boolean;
  minLecturePricePiasters: number;
  copy: CourseOutlineCopy;
  questionsCopy: AppMessages['lectureQuestions'];
  isEditingSection: boolean;
  isAddingLecture: boolean;
  editingLectureId: string | null;
  onOutlineChange: (
    updater:
      CourseSection[] | ((prevSections: CourseSection[]) => CourseSection[]),
  ) => void;
  onStartEditSection: () => void;
  onCancelEditSection: () => void;
  onSaveSectionTitle: (
    sectionId: string,
    title: string,
  ) => Promise<CourseSectionMutationApiResult>;
  onSectionUpdated: (sections: CourseSection[]) => void;
  onReorderSection: (sectionIndex: number, direction: 'up' | 'down') => void;
  onToggleAddLecture: () => void;
  onCreateLecture: (
    sectionId: string,
    payload: CreateSectionLectureInput,
  ) => Promise<CourseLectureMutationApiResult>;
  onLectureCreated: (sections: CourseSection[]) => void;
  onStartEditLecture: (lecture: CourseLecture) => void;
  onCancelEditLecture: () => void;
  onUpdateLecture: (
    sectionId: string,
    lectureId: string,
    payload: UpdateSectionLectureInput,
  ) => Promise<CourseLectureMutationApiResult>;
  onLectureUpdated: (sections: CourseSection[]) => void;
  onReorderLecture: (
    section: CourseSection,
    lectureIndex: number,
    direction: 'up' | 'down',
  ) => void;
  onMinPriceUpdated: (minPricePiasters: number) => void;
  onInteractionStart: () => void;
}

export function CourseSectionCard({
  courseId,
  apiBaseUrl,
  section,
  sectionIndex,
  totalSections,
  isDraft,
  canAddOutlineContent,
  busy,
  minLecturePricePiasters,
  copy,
  questionsCopy,
  isEditingSection,
  isAddingLecture,
  editingLectureId,
  onOutlineChange,
  onStartEditSection,
  onCancelEditSection,
  onSaveSectionTitle,
  onSectionUpdated,
  onReorderSection,
  onToggleAddLecture,
  onCreateLecture,
  onLectureCreated,
  onStartEditLecture,
  onCancelEditLecture,
  onUpdateLecture,
  onLectureUpdated,
  onReorderLecture,
  onMinPriceUpdated,
  onInteractionStart,
}: CourseSectionCardProps): React.JSX.Element {
  const allowAdd = canAddOutlineContent ?? isDraft;
  const [viewsLectureId, setViewsLectureId] = useState<string>();
  const [questionsLectureId, setQuestionsLectureId] = useState<string>();
  const [editSectionTitle, setEditSectionTitle] = useState(section.title);
  const [editSectionError, setEditSectionError] = useState<string | null>(null);
  const [expandedItemsByLecture, setExpandedItemsByLecture] = useState<
    Record<string, boolean>
  >({});
  const [mountedItemsByLecture, setMountedItemsByLecture] = useState<
    Record<string, boolean>
  >({});

  const toggleLectureItemsPanel = (
    lectureId: string,
    currentlyExpanded: boolean,
  ) => {
    const nextExpanded = !currentlyExpanded;
    if (nextExpanded) {
      setMountedItemsByLecture((prev) =>
        prev[lectureId] ? prev : { ...prev, [lectureId]: true },
      );
    }
    setExpandedItemsByLecture((prev) => ({
      ...prev,
      [lectureId]: nextExpanded,
    }));
  };

  const handleOpenEditSection = () => {
    setEditSectionTitle(section.title);
    setEditSectionError(null);
    onStartEditSection();
  };

  const handleSaveSectionSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isDraft || busy) {
      return;
    }

    onInteractionStart();
    setEditSectionError(null);

    const parsed = sectionTitleSchema.safeParse(editSectionTitle);
    if (!parsed.success) {
      setEditSectionError(copy.errors.invalidSectionTitle);
      return;
    }

    const result = await onSaveSectionTitle(section.id, parsed.data);
    if (!result.ok) {
      const mapped = mapOutlineMutationError(
        result,
        minLecturePricePiasters,
        copy,
        { targetKind: 'section' },
      );
      setEditSectionError(mapped.fieldErrors.title ?? mapped.formError);
      return;
    }

    onSectionUpdated(result.data.sections);
  };

  return (
    <li
      data-section-id={section.id}
      className="rounded-2xl border border-line bg-subtle p-4 sm:p-5"
    >
      {isEditingSection ? (
        <form
          noValidate
          onSubmit={(e) => void handleSaveSectionSubmit(e)}
          className="space-y-3"
        >
          <label
            htmlFor={`edit-section-${section.id}`}
            className="block text-sm font-semibold text-muted"
          >
            {copy.editSectionTitleLabel}
          </label>
          <input
            id={`edit-section-${section.id}`}
            type="text"
            value={editSectionTitle}
            disabled={busy}
            aria-invalid={Boolean(editSectionError)}
            aria-describedby={
              editSectionError ? `edit-section-${section.id}-error` : undefined
            }
            onChange={(e) => {
              setEditSectionTitle(e.target.value);
              setEditSectionError(null);
            }}
            className="studio-field disabled:opacity-60"
          />
          {editSectionError ? (
            <p
              id={`edit-section-${section.id}-error`}
              role="alert"
              className="text-sm font-semibold text-accent"
            >
              {editSectionError}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" disabled={busy}>
              <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {busy ? copy.savingSectionLabel : copy.saveSectionCta}
              </span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={onCancelEditSection}
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.cancelCta}</span>
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <Badge variant="ink">
              {copy.sectionOrderLabel}{' '}
              <bdi dir="ltr" className="tabular-nums font-mono">
                {section.sortOrder}
              </bdi>
            </Badge>
            <h3 className="text-base font-extrabold text-ink">
              {section.title}
            </h3>
            <span className="text-xs font-semibold text-muted">
              (
              <bdi dir="ltr" className="tabular-nums font-mono">
                {section.lectures.length}
              </bdi>{' '}
              {copy.sectionLecturesCountLabel})
            </span>
          </div>

          {isDraft ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || sectionIndex === 0}
                aria-label={`${copy.moveSectionUpLabel}: ${section.title}`}
                onClick={() => onReorderSection(sectionIndex, 'up')}
              >
                <ArrowUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || sectionIndex === totalSections - 1}
                aria-label={`${copy.moveSectionDownLabel}: ${section.title}`}
                onClick={() => onReorderSection(sectionIndex, 'down')}
              >
                <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                aria-label={`${copy.editSectionCta}: ${section.title}`}
                onClick={handleOpenEditSection}
              >
                <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{copy.editSectionCta}</span>
              </Button>
            </div>
          ) : null}
        </div>
      )}

      {section.lectures.length === 0 ? (
        <p className="mt-4 rounded-xl border border-line bg-canvas px-4 py-3 text-sm font-medium text-muted">
          {copy.emptySectionLectures}
        </p>
      ) : (
        <ol
          aria-label={section.title}
          className="mt-4 divide-y divide-line rounded-xl border border-line bg-canvas"
        >
          {section.lectures.map((lecture, lectureIndex) => {
            const isEditingThisLecture = editingLectureId === lecture.id;
            const viewsOpen = viewsLectureId === lecture.id;
            const questionsOpen = questionsLectureId === lecture.id;
            const isItemsExpanded =
              expandedItemsByLecture[lecture.id] ?? lecture.items.length > 0;
            const isItemsMounted =
              isItemsExpanded ||
              lecture.items.length > 0 ||
              Boolean(mountedItemsByLecture[lecture.id]);

            return (
              <li
                key={lecture.id}
                data-lecture-id={lecture.id}
                className="p-3.5 sm:px-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                    <span
                      dir="ltr"
                      className="tabular-nums font-mono text-sm font-bold text-muted"
                    >
                      {lecture.sortOrder}.
                    </span>
                    <span className="text-sm font-extrabold text-ink">
                      {lecture.title}
                    </span>
                    {lecture.isFree ? (
                      <Badge variant="accent">{copy.freePreviewBadge}</Badge>
                    ) : (
                      <Badge variant="default">
                        <bdi dir="ltr" className="tabular-nums font-mono">
                          {formatLecturePriceDisplay(
                            lecture.pricePiasters ?? 0,
                            copy.currencyUnit,
                          )}
                        </bdi>
                      </Badge>
                    )}
                    <Badge variant="default">
                      <Film className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <bdi dir="ltr" className="tabular-nums font-mono">
                        {lecture.items.length}
                      </bdi>
                      <span className="sr-only">
                        {copy.videos.itemsCountLabel}
                      </span>
                    </Badge>
                    {!lecture.isPublished ? (
                      <Badge variant="alert">
                        {copy.lectureUnpublishedBadge}
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant={viewsOpen ? 'default' : 'outline'}
                      aria-expanded={viewsOpen}
                      aria-label={`${copy.viewCounts.heading}: ${lecture.title}`}
                      onClick={() =>
                        setViewsLectureId(viewsOpen ? undefined : lecture.id)
                      }
                    >
                      <Eye className="size-4" aria-hidden />
                      {copy.viewCounts.heading}
                    </Button>
                    {!isDraft && (
                      <Button
                        size="sm"
                        variant={questionsOpen ? 'default' : 'outline'}
                        aria-expanded={questionsOpen}
                        aria-label={`${questionsCopy.heading}: ${lecture.title}`}
                        onClick={() =>
                          setQuestionsLectureId(
                            questionsOpen ? undefined : lecture.id,
                          )
                        }
                      >
                        <MessagesSquare className="size-4" aria-hidden />
                        {questionsCopy.heading}
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant={isItemsExpanded ? 'default' : 'outline'}
                      aria-expanded={isItemsExpanded}
                      aria-label={`${copy.videos.toggleItemsCta}: ${lecture.title}`}
                      onClick={() =>
                        toggleLectureItemsPanel(lecture.id, isItemsExpanded)
                      }
                    >
                      <Film className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {isItemsExpanded
                          ? copy.videos.closeItemsCta
                          : copy.videos.toggleItemsCta}
                      </span>
                    </Button>

                    {isDraft ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || lectureIndex === 0}
                          aria-label={`${copy.moveLectureUpLabel}: ${lecture.title}`}
                          onClick={() =>
                            onReorderLecture(section, lectureIndex, 'up')
                          }
                        >
                          <ArrowUp
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={
                            busy || lectureIndex === section.lectures.length - 1
                          }
                          aria-label={`${copy.moveLectureDownLabel}: ${lecture.title}`}
                          onClick={() =>
                            onReorderLecture(section, lectureIndex, 'down')
                          }
                        >
                          <ArrowDown
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          aria-label={`${copy.editLectureCta}: ${lecture.title}`}
                          onClick={() => onStartEditLecture(lecture)}
                        >
                          <Pencil
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{copy.editLectureCta}</span>
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>

                {!lecture.isPublished && lecture.unpublishReason ? (
                  <p className="mt-2 rounded-lg bg-tint px-3 py-1.5 text-xs font-bold text-accent">
                    {copy.lectureUnpublishReasonPrefix}{' '}
                    {lecture.unpublishReason}
                  </p>
                ) : null}

                {isDraft && isEditingThisLecture ? (
                  <LectureFormPanel
                    key={`${lecture.id}-${lecture.updatedAt}-${lecture.isFree}-${lecture.pricePiasters ?? 'free'}`}
                    mode="edit"
                    existingLecture={lecture}
                    idPrefix={`edit-lecture-${lecture.id}`}
                    heading={copy.editLectureHeading}
                    submitLabel={copy.saveLectureChangesCta}
                    submittingLabel={copy.savingLectureLabel}
                    copy={copy}
                    minLecturePricePiasters={minLecturePricePiasters}
                    busy={busy}
                    className="mt-4 space-y-4 rounded-xl border border-line bg-subtle p-4"
                    onInteractionStart={onInteractionStart}
                    onSubmitPayload={(payload) =>
                      onUpdateLecture(section.id, lecture.id, payload)
                    }
                    onSuccess={onLectureUpdated}
                    onMinPriceUpdated={onMinPriceUpdated}
                    onCancel={onCancelEditLecture}
                  />
                ) : null}

                {viewsOpen && (
                  <LectureVideoViewCounts
                    key={lecture.items
                      .filter((item) => item.type === 'VIDEO')
                      .map((item) => item.id)
                      .join(',')}
                    courseId={courseId}
                    lectureId={lecture.id}
                    copy={copy.viewCounts}
                    apiBaseUrl={apiBaseUrl}
                  />
                )}

                {questionsOpen && !isDraft && (
                  <LectureQuestions
                    courseId={courseId}
                    lectureId={lecture.id}
                    teacher
                    copy={questionsCopy}
                    apiBaseUrl={apiBaseUrl}
                  />
                )}

                {isItemsMounted ? (
                  <div className={isItemsExpanded ? undefined : 'hidden'}>
                    <LectureItemsPanel
                      courseId={courseId}
                      sectionId={section.id}
                      lecture={lecture}
                      isDraft={isDraft}
                      busy={busy}
                      copy={copy.videos}
                      attachmentsCopy={copy.attachments}
                      quizzesCopy={copy.quizzes}
                      apiBaseUrl={apiBaseUrl}
                      onOutlineChange={onOutlineChange}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      {allowAdd ? (
        <div className="mt-4">
          <Button
            type="button"
            size="sm"
            variant={isAddingLecture ? 'outline' : 'default'}
            disabled={busy}
            onClick={onToggleAddLecture}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isAddingLecture ? copy.closeAddLectureCta : copy.addLectureCta}
            </span>
          </Button>

          {isAddingLecture ? (
            <LectureFormPanel
              key={`add-lecture-${section.id}`}
              mode="create"
              idPrefix={`add-lecture-${section.id}`}
              heading={copy.addLectureHeading}
              submitLabel={copy.saveNewLectureCta}
              submittingLabel={copy.savingLectureLabel}
              copy={copy}
              minLecturePricePiasters={minLecturePricePiasters}
              busy={busy}
              onInteractionStart={onInteractionStart}
              onSubmitPayload={(payload) =>
                onCreateLecture(section.id, payload)
              }
              onSuccess={onLectureCreated}
              onMinPriceUpdated={onMinPriceUpdated}
              onCancel={onToggleAddLecture}
            />
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
