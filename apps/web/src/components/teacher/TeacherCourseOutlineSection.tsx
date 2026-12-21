'use client';

import { useState, type FormEvent } from 'react';
import { sectionTitleSchema, type CourseSection } from '@ma3afer/shared';
import { Layers, Plus } from 'lucide-react';
import type { AppMessages } from '@/i18n';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  createCourseSection,
  createSectionLecture,
  reorderCourseSections,
  reorderSectionLectures,
  updateCourseSection,
  updateSectionLecture,
  type CourseOutlineMutationApiResult,
} from '@/lib/api/teacher-courses';
import { CourseSectionCard } from './CourseSectionCard';
import {
  formatLecturePriceDisplay,
  mapOutlineMutationError,
  swapOrderIds,
  type CourseOutlineCopy,
} from './course-outline-helpers';

interface TeacherCourseOutlineSectionProps {
  courseId: string;
  isDraft: boolean;
  canAddOutlineContent?: boolean;
  sections: readonly CourseSection[];
  minLecturePricePiasters: number;
  copy: CourseOutlineCopy;
  questionsCopy: AppMessages['lectureQuestions'];
  apiBaseUrl?: string;
  onOutlineChange: (
    updater:
      CourseSection[] | ((prevSections: CourseSection[]) => CourseSection[]),
  ) => void;
  onMinPriceUpdated: (minPricePiasters: number) => void;
}

export function TeacherCourseOutlineSection({
  courseId,
  isDraft,
  canAddOutlineContent,
  sections,
  minLecturePricePiasters,
  copy,
  questionsCopy,
  apiBaseUrl,
  onOutlineChange,
  onMinPriceUpdated,
}: TeacherCourseOutlineSectionProps): React.JSX.Element {
  const allowAdd = canAddOutlineContent ?? isDraft;
  const [busy, setBusy] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [outlineError, setOutlineError] = useState<string | null>(null);

  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [addSectionError, setAddSectionError] = useState<string | null>(null);

  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [addingLectureSectionId, setAddingLectureSectionId] = useState<
    string | null
  >(null);
  const [editingLecture, setEditingLecture] = useState<{
    sectionId: string;
    lectureId: string;
  } | null>(null);

  const totalLecturesCount = sections.reduce(
    (sum, section) => sum + section.lectures.length,
    0,
  );

  const clearBannerMessages = () => {
    setNoticeMessage(null);
    setOutlineError(null);
  };

  async function withBusy<T>(fn: () => Promise<T>): Promise<T> {
    setBusy(true);
    try {
      return await fn();
    } finally {
      setBusy(false);
    }
  }

  async function runReorder(
    ids: readonly string[],
    index: number,
    direction: 'up' | 'down',
    targetKind: 'section' | 'lecture',
    successNotice: string,
    callApi: (nextIds: string[]) => Promise<CourseOutlineMutationApiResult>,
  ): Promise<void> {
    if (!isDraft || busy) {
      return;
    }

    const nextIds = swapOrderIds(ids, index, direction);
    if (!nextIds) {
      return;
    }

    clearBannerMessages();
    const result = await withBusy(() => callApi(nextIds));
    if (!result.ok) {
      const mapped = mapOutlineMutationError(
        result,
        minLecturePricePiasters,
        copy,
        { targetKind },
      );
      setOutlineError(mapped.formError ?? copy.errors.actionFailed);
      return;
    }

    onOutlineChange(result.data.sections);
    setNoticeMessage(successNotice);
  }

  const handleAddSection = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!allowAdd || busy) {
      return;
    }

    clearBannerMessages();
    setAddSectionError(null);

    const parsed = sectionTitleSchema.safeParse(newSectionTitle);
    if (!parsed.success) {
      setAddSectionError(copy.errors.invalidSectionTitle);
      return;
    }

    const result = await withBusy(() =>
      createCourseSection(
        courseId,
        { title: parsed.data },
        { baseUrl: apiBaseUrl },
      ),
    );
    if (!result.ok) {
      const mapped = mapOutlineMutationError(
        result,
        minLecturePricePiasters,
        copy,
        { targetKind: 'section' },
      );
      setAddSectionError(mapped.fieldErrors.title ?? mapped.formError);
      return;
    }

    onOutlineChange(result.data.sections);
    setNewSectionTitle('');
    setNoticeMessage(copy.notices.sectionAdded);
  };

  return (
    <section
      aria-labelledby="course-outline-heading"
      className="rounded-2xl border border-line bg-canvas p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div className="space-y-1">
          <h2
            id="course-outline-heading"
            className="flex items-center gap-2 text-xl font-extrabold"
          >
            <Layers className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{copy.heading}</span>
          </h2>
          <p className="text-sm font-medium text-muted">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="ink">
            {copy.sectionsCountLabel}:{' '}
            <bdi dir="ltr" className="tabular-nums font-mono">
              {sections.length}
            </bdi>
          </Badge>
          <Badge variant="default">
            {copy.lecturesCountLabel}:{' '}
            <bdi dir="ltr" className="tabular-nums font-mono">
              {totalLecturesCount}
            </bdi>
          </Badge>
          <Badge variant="default">
            {copy.minPriceBadgeLabel}:{' '}
            <bdi dir="ltr" className="tabular-nums font-mono">
              {formatLecturePriceDisplay(
                minLecturePricePiasters,
                copy.currencyUnit,
              )}
            </bdi>
          </Badge>
        </div>
      </div>

      {!allowAdd ? (
        <p
          role="status"
          className="mt-4 rounded-xl bg-tint px-4 py-3 text-sm font-bold text-accent"
        >
          {copy.readOnlyNotice}
        </p>
      ) : !isDraft ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-line bg-subtle px-4 py-3 text-sm font-bold text-ink"
        >
          {copy.publishedAddOnlyNotice}
        </p>
      ) : null}

      {noticeMessage ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-line bg-subtle px-4 py-3 text-sm font-extrabold text-ink"
        >
          {noticeMessage}
        </p>
      ) : null}

      {outlineError ? (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-tint px-4 py-3 text-sm font-bold text-accent"
        >
          {outlineError}
        </p>
      ) : null}

      {allowAdd ? (
        <form
          noValidate
          onSubmit={(e) => void handleAddSection(e)}
          className="mt-5 rounded-2xl border border-line bg-subtle p-4"
        >
          <h3 className="text-sm font-extrabold text-ink">
            {copy.addSectionHeading}
          </h3>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="add-section-title"
                className="mb-1.5 block text-sm font-semibold text-muted"
              >
                {copy.sectionTitleLabel}
              </label>
              <input
                id="add-section-title"
                type="text"
                value={newSectionTitle}
                disabled={busy}
                placeholder={copy.sectionTitlePlaceholder}
                aria-invalid={Boolean(addSectionError)}
                aria-describedby={
                  addSectionError ? 'add-section-title-error' : undefined
                }
                onChange={(e) => {
                  setNewSectionTitle(e.target.value);
                  setAddSectionError(null);
                }}
                className="studio-field disabled:opacity-60"
              />
            </div>

            <Button type="submit" disabled={busy}>
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{busy ? copy.addingSectionLabel : copy.addSectionCta}</span>
            </Button>
          </div>
          {addSectionError ? (
            <p
              id="add-section-title-error"
              role="alert"
              className="mt-2 text-sm font-semibold text-accent"
            >
              {addSectionError}
            </p>
          ) : null}
        </form>
      ) : null}

      {sections.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-line bg-subtle p-4 text-sm font-bold text-muted">
          {copy.emptyOutline}
        </p>
      ) : (
        <ol aria-label={copy.heading} className="mt-5 space-y-4">
          {sections.map((section, sectionIndex) => (
            <CourseSectionCard
              key={section.id}
              courseId={courseId}
              apiBaseUrl={apiBaseUrl}
              section={section}
              sectionIndex={sectionIndex}
              totalSections={sections.length}
              isDraft={isDraft}
              canAddOutlineContent={allowAdd}
              busy={busy}
              minLecturePricePiasters={minLecturePricePiasters}
              copy={copy}
              questionsCopy={questionsCopy}
              isEditingSection={editingSectionId === section.id}
              isAddingLecture={addingLectureSectionId === section.id}
              editingLectureId={
                editingLecture?.sectionId === section.id
                  ? editingLecture.lectureId
                  : null
              }
              onOutlineChange={onOutlineChange}
              onInteractionStart={clearBannerMessages}
              onStartEditSection={() => {
                clearBannerMessages();
                setEditingSectionId(section.id);
              }}
              onCancelEditSection={() => setEditingSectionId(null)}
              onSaveSectionTitle={(sectionId, title) =>
                withBusy(() =>
                  updateCourseSection(
                    courseId,
                    sectionId,
                    { title },
                    { baseUrl: apiBaseUrl },
                  ),
                )
              }
              onSectionUpdated={(nextSections) => {
                onOutlineChange(nextSections);
                setEditingSectionId(null);
                setNoticeMessage(copy.notices.sectionUpdated);
              }}
              onReorderSection={(idx, direction) => {
                void runReorder(
                  sections.map((item) => item.id),
                  idx,
                  direction,
                  'section',
                  copy.notices.sectionsReordered,
                  (nextIds) =>
                    reorderCourseSections(
                      courseId,
                      { sectionIds: nextIds },
                      { baseUrl: apiBaseUrl },
                    ),
                );
              }}
              onToggleAddLecture={() => {
                clearBannerMessages();
                setEditingLecture(null);
                setAddingLectureSectionId((prev) =>
                  prev === section.id ? null : section.id,
                );
              }}
              onCreateLecture={(sectionId, payload) =>
                withBusy(() =>
                  createSectionLecture(courseId, sectionId, payload, {
                    baseUrl: apiBaseUrl,
                  }),
                )
              }
              onLectureCreated={(nextSections) => {
                onOutlineChange(nextSections);
                setAddingLectureSectionId(null);
                setNoticeMessage(copy.notices.lectureAdded);
              }}
              onStartEditLecture={(lecture) => {
                clearBannerMessages();
                setAddingLectureSectionId(null);
                setEditingLecture({
                  sectionId: section.id,
                  lectureId: lecture.id,
                });
              }}
              onCancelEditLecture={() => setEditingLecture(null)}
              onUpdateLecture={(sectionId, lectureId, payload) =>
                withBusy(() =>
                  updateSectionLecture(
                    courseId,
                    sectionId,
                    lectureId,
                    payload,
                    {
                      baseUrl: apiBaseUrl,
                    },
                  ),
                )
              }
              onLectureUpdated={(nextSections) => {
                onOutlineChange(nextSections);
                setEditingLecture(null);
                setNoticeMessage(copy.notices.lectureUpdated);
              }}
              onReorderLecture={(sec, idx, direction) => {
                void runReorder(
                  sec.lectures.map((lecture) => lecture.id),
                  idx,
                  direction,
                  'lecture',
                  copy.notices.lecturesReordered,
                  (nextIds) =>
                    reorderSectionLectures(
                      courseId,
                      sec.id,
                      { lectureIds: nextIds },
                      { baseUrl: apiBaseUrl },
                    ),
                );
              }}
              onMinPriceUpdated={onMinPriceUpdated}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
