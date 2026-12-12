'use client';

import { useMemo, useState } from 'react';
import {
  createSubjectInputSchema,
  createSubjectOfferingInputSchema,
  updateSubjectInputSchema,
  updateSubjectOfferingInputSchema,
  type AdminGradeItem,
  type AdminSubjectItem,
  type AdminSubjectOfferingItem,
} from '@ma3afer/shared';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import {
  createAdminSubject,
  createAdminSubjectOffering,
  deleteAdminSubject,
  deleteAdminSubjectOffering,
  updateAdminSubject,
  updateAdminSubjectOffering,
} from '@/lib/api/admin-catalog';
import {
  adminFieldClassName,
  buildOptionalSlug,
  buildOptionalSortOrder,
  formatCatalogApiError,
} from './catalog-form-helpers';

interface SubjectsOfferingsPanelProps {
  messages: AppMessages;
  apiBaseUrl?: string;
  grades: readonly AdminGradeItem[];
  subjects: readonly AdminSubjectItem[];
  offerings: readonly AdminSubjectOfferingItem[];
  onCatalogMutated: () => Promise<void>;
  onFeedback: (feedback: {
    error?: string | null;
    notice?: string | null;
  }) => void;
}

export function SubjectsOfferingsPanel({
  messages,
  apiBaseUrl,
  grades,
  subjects,
  offerings,
  onCatalogMutated,
  onFeedback,
}: SubjectsOfferingsPanelProps): React.JSX.Element {
  const copy = messages.adminCatalog;
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Create Subject form
  const [newSubjectNameAr, setNewSubjectNameAr] = useState('');
  const [newSubjectSlug, setNewSubjectSlug] = useState('');
  const [newSubjectSortOrder, setNewSubjectSortOrder] = useState('');

  // Edit / Delete Subject
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editSubjectNameAr, setEditSubjectNameAr] = useState('');
  const [editSubjectSlug, setEditSubjectSlug] = useState('');
  const [editSubjectSortOrder, setEditSubjectSortOrder] = useState('');
  const [confirmDeleteSubjectId, setConfirmDeleteSubjectId] = useState<
    string | null
  >(null);

  // Create Offering form
  const [newOfferingSubjectId, setNewOfferingSubjectId] = useState('');
  const [newOfferingGradeId, setNewOfferingGradeId] = useState('');
  const [newOfferingTrackId, setNewOfferingTrackId] = useState('');
  const [newOfferingSortOrder, setNewOfferingSortOrder] = useState('');

  // Edit / Delete Offering
  const [editingOfferingId, setEditingOfferingId] = useState<string | null>(
    null,
  );
  const [editOfferingSubjectId, setEditOfferingSubjectId] = useState('');
  const [editOfferingGradeId, setEditOfferingGradeId] = useState('');
  const [editOfferingTrackId, setEditOfferingTrackId] = useState('');
  const [editOfferingSortOrder, setEditOfferingSortOrder] = useState('');
  const [confirmDeleteOfferingId, setConfirmDeleteOfferingId] = useState<
    string | null
  >(null);

  // Filters
  const [filterGradeId, setFilterGradeId] = useState('');
  const [filterTrackId, setFilterTrackId] = useState('');

  const gradeById = useMemo(
    () => new Map(grades.map((grade) => [grade.id, grade])),
    [grades],
  );

  const newOfferingTracks = useMemo(
    () => gradeById.get(newOfferingGradeId)?.tracks ?? [],
    [gradeById, newOfferingGradeId],
  );

  const editOfferingTracks = useMemo(
    () => gradeById.get(editOfferingGradeId)?.tracks ?? [],
    [gradeById, editOfferingGradeId],
  );

  const filterTracks = useMemo(
    () => (filterGradeId ? (gradeById.get(filterGradeId)?.tracks ?? []) : []),
    [filterGradeId, gradeById],
  );

  const visibleOfferings = useMemo(
    () =>
      offerings.filter((offering) => {
        if (filterGradeId && offering.gradeId !== filterGradeId) {
          return false;
        }
        if (filterTrackId && offering.trackId !== filterTrackId) {
          return false;
        }
        return true;
      }),
    [filterGradeId, filterTrackId, offerings],
  );

  const handleCreateSubject = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onFeedback({ error: null, notice: null });

    const parsed = createSubjectInputSchema.safeParse({
      nameAr: newSubjectNameAr,
      slug: buildOptionalSlug(newSubjectSlug),
      sortOrder: buildOptionalSortOrder(newSubjectSortOrder),
    });
    if (!parsed.success) {
      onFeedback({
        error: parsed.error.issues[0]?.message ?? copy.common.actionFailedError,
      });
      return;
    }

    setBusyKey('create-subject');
    try {
      const result = await createAdminSubject(parsed.data, {
        baseUrl: apiBaseUrl,
      });
      if (!result.ok) {
        onFeedback({
          error: formatCatalogApiError(
            result,
            copy.common.actionFailedError,
            copy.common.networkError,
          ),
        });
        return;
      }

      setNewSubjectNameAr('');
      setNewSubjectSlug('');
      setNewSubjectSortOrder('');
      await onCatalogMutated();
      onFeedback({ notice: copy.subjects.createdNotice });
    } finally {
      setBusyKey(null);
    }
  };

  const startEditingSubject = (subject: AdminSubjectItem) => {
    setConfirmDeleteSubjectId(null);
    setEditingSubjectId(subject.id);
    setEditSubjectNameAr(subject.nameAr);
    setEditSubjectSlug(subject.slug);
    setEditSubjectSortOrder(String(subject.sortOrder));
  };

  const handleUpdateSubject = async (
    e: React.FormEvent<HTMLFormElement>,
    subjectId: string,
  ) => {
    e.preventDefault();
    onFeedback({ error: null, notice: null });

    const parsed = updateSubjectInputSchema.safeParse({
      nameAr: editSubjectNameAr,
      slug: buildOptionalSlug(editSubjectSlug),
      sortOrder: buildOptionalSortOrder(editSubjectSortOrder),
    });
    if (!parsed.success) {
      onFeedback({
        error: parsed.error.issues[0]?.message ?? copy.common.actionFailedError,
      });
      return;
    }

    setBusyKey(`edit-subject-${subjectId}`);
    try {
      const result = await updateAdminSubject(subjectId, parsed.data, {
        baseUrl: apiBaseUrl,
      });
      if (!result.ok) {
        onFeedback({
          error: formatCatalogApiError(
            result,
            copy.common.actionFailedError,
            copy.common.networkError,
          ),
        });
        return;
      }

      setEditingSubjectId(null);
      await onCatalogMutated();
      onFeedback({ notice: copy.subjects.updatedNotice });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteSubject = async (subjectId: string) => {
    onFeedback({ error: null, notice: null });
    setBusyKey(`delete-subject-${subjectId}`);
    try {
      const result = await deleteAdminSubject(subjectId, {
        baseUrl: apiBaseUrl,
      });
      if (!result.ok) {
        onFeedback({
          error: formatCatalogApiError(
            result,
            copy.common.actionFailedError,
            copy.common.networkError,
          ),
        });
        setConfirmDeleteSubjectId(null);
        return;
      }

      setConfirmDeleteSubjectId(null);
      await onCatalogMutated();
      onFeedback({ notice: copy.subjects.deletedNotice });
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateOffering = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onFeedback({ error: null, notice: null });

    const parsed = createSubjectOfferingInputSchema.safeParse({
      subjectId: newOfferingSubjectId,
      gradeId: newOfferingGradeId,
      trackId: newOfferingTrackId,
      sortOrder: buildOptionalSortOrder(newOfferingSortOrder),
    });
    if (!parsed.success) {
      onFeedback({
        error: parsed.error.issues[0]?.message ?? copy.common.actionFailedError,
      });
      return;
    }

    const validPair = newOfferingTracks.some(
      (track) => track.id === parsed.data.trackId,
    );
    if (!validPair) {
      onFeedback({ error: copy.offerings.invalidGradeTrackError });
      return;
    }

    setBusyKey('create-offering');
    try {
      const result = await createAdminSubjectOffering(parsed.data, {
        baseUrl: apiBaseUrl,
      });
      if (!result.ok) {
        onFeedback({
          error: formatCatalogApiError(
            result,
            copy.common.actionFailedError,
            copy.common.networkError,
          ),
        });
        return;
      }

      setNewOfferingSortOrder('');
      await onCatalogMutated();
      onFeedback({ notice: copy.offerings.createdNotice });
    } finally {
      setBusyKey(null);
    }
  };

  const startEditingOffering = (offering: AdminSubjectOfferingItem) => {
    setConfirmDeleteOfferingId(null);
    setEditingOfferingId(offering.id);
    setEditOfferingSubjectId(offering.subjectId);
    setEditOfferingGradeId(offering.gradeId);
    setEditOfferingTrackId(offering.trackId);
    setEditOfferingSortOrder(String(offering.sortOrder));
  };

  const handleUpdateOffering = async (
    e: React.FormEvent<HTMLFormElement>,
    offeringId: string,
  ) => {
    e.preventDefault();
    onFeedback({ error: null, notice: null });

    const parsed = updateSubjectOfferingInputSchema.safeParse({
      subjectId: editOfferingSubjectId,
      gradeId: editOfferingGradeId,
      trackId: editOfferingTrackId,
      sortOrder: buildOptionalSortOrder(editOfferingSortOrder),
    });
    if (!parsed.success) {
      onFeedback({
        error: parsed.error.issues[0]?.message ?? copy.common.actionFailedError,
      });
      return;
    }

    const validPair = editOfferingTracks.some(
      (track) => track.id === parsed.data.trackId,
    );
    if (!validPair) {
      onFeedback({ error: copy.offerings.invalidGradeTrackError });
      return;
    }

    setBusyKey(`edit-offering-${offeringId}`);
    try {
      const result = await updateAdminSubjectOffering(offeringId, parsed.data, {
        baseUrl: apiBaseUrl,
      });
      if (!result.ok) {
        onFeedback({
          error: formatCatalogApiError(
            result,
            copy.common.actionFailedError,
            copy.common.networkError,
          ),
        });
        return;
      }

      setEditingOfferingId(null);
      await onCatalogMutated();
      onFeedback({ notice: copy.offerings.updatedNotice });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteOffering = async (offeringId: string) => {
    onFeedback({ error: null, notice: null });
    setBusyKey(`delete-offering-${offeringId}`);
    try {
      const result = await deleteAdminSubjectOffering(offeringId, {
        baseUrl: apiBaseUrl,
      });
      if (!result.ok) {
        onFeedback({
          error: formatCatalogApiError(
            result,
            copy.common.actionFailedError,
            copy.common.networkError,
          ),
        });
        setConfirmDeleteOfferingId(null);
        return;
      }

      setConfirmDeleteOfferingId(null);
      await onCatalogMutated();
      onFeedback({ notice: copy.offerings.deletedNotice });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="admin-subjects-heading" className="space-y-4">
        <h3 id="admin-subjects-heading" className="text-lg font-black">
          {'// '}
          {copy.subjects.heading}
        </h3>

        <form
          onSubmit={(e) => void handleCreateSubject(e)}
          noValidate
          className="space-y-4 border-2 border-[var(--color-ink)] bg-[var(--color-canvas-deep)] p-4"
        >
          <h4 className="text-sm font-black">{copy.subjects.createTitle}</h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="new-subject-name"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.common.nameArLabel}
              </label>
              <input
                id="new-subject-name"
                type="text"
                value={newSubjectNameAr}
                onChange={(e) => setNewSubjectNameAr(e.target.value)}
                placeholder={copy.subjects.namePlaceholder}
                className={adminFieldClassName}
                required
              />
            </div>

            <div>
              <label
                htmlFor="new-subject-slug"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.common.slugLabel}
              </label>
              <input
                id="new-subject-slug"
                type="text"
                dir="ltr"
                value={newSubjectSlug}
                onChange={(e) => setNewSubjectSlug(e.target.value)}
                placeholder={copy.common.slugPlaceholder}
                className={`${adminFieldClassName} tabular-telemetry text-start`}
              />
              <p className="mt-1 font-body text-xs font-bold">
                {copy.common.slugHint}
              </p>
            </div>

            <div>
              <label
                htmlFor="new-subject-sort"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.common.sortOrderLabel}
              </label>
              <input
                id="new-subject-sort"
                type="number"
                min={0}
                max={10000}
                dir="ltr"
                value={newSubjectSortOrder}
                onChange={(e) => setNewSubjectSortOrder(e.target.value)}
                className={`${adminFieldClassName} tabular-telemetry text-start`}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={busyKey === 'create-subject'}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {busyKey === 'create-subject'
                  ? copy.common.creatingLabel
                  : copy.common.createCta}
              </span>
            </Button>
          </div>
        </form>

        {subjects.length === 0 ? (
          <p className="border-2 border-[var(--color-ink)] bg-[var(--color-canvas)] p-5 font-body text-sm font-bold">
            {copy.subjects.emptyMessage}
          </p>
        ) : (
          <div className="divide-y-2 divide-[var(--color-ink)] border-2 border-[var(--color-ink)] bg-[var(--color-canvas)]">
            {subjects.map((subject) => {
              const isEditing = editingSubjectId === subject.id;
              const isConfirmingDelete = confirmDeleteSubjectId === subject.id;

              return (
                <article
                  key={subject.id}
                  data-testid={`subject-row-${subject.id}`}
                  className="p-4"
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => void handleUpdateSubject(e, subject.id)}
                      noValidate
                      className="space-y-3 border-2 border-[var(--color-ink)] bg-[var(--color-canvas-deep)] p-3"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label
                            htmlFor={`edit-subject-name-${subject.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.common.nameArLabel}
                          </label>
                          <input
                            id={`edit-subject-name-${subject.id}`}
                            type="text"
                            value={editSubjectNameAr}
                            onChange={(e) =>
                              setEditSubjectNameAr(e.target.value)
                            }
                            className={adminFieldClassName}
                            required
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-subject-slug-${subject.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.common.slugLabel}
                          </label>
                          <input
                            id={`edit-subject-slug-${subject.id}`}
                            type="text"
                            dir="ltr"
                            value={editSubjectSlug}
                            onChange={(e) => setEditSubjectSlug(e.target.value)}
                            className={`${adminFieldClassName} tabular-telemetry text-start`}
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-subject-sort-${subject.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.common.sortOrderLabel}
                          </label>
                          <input
                            id={`edit-subject-sort-${subject.id}`}
                            type="number"
                            min={0}
                            max={10000}
                            dir="ltr"
                            value={editSubjectSortOrder}
                            onChange={(e) =>
                              setEditSubjectSortOrder(e.target.value)
                            }
                            className={`${adminFieldClassName} tabular-telemetry text-start`}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="submit"
                          size="sm"
                          disabled={busyKey === `edit-subject-${subject.id}`}
                        >
                          {busyKey === `edit-subject-${subject.id}`
                            ? copy.common.savingLabel
                            : copy.common.saveCta}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingSubjectId(null)}
                        >
                          {copy.common.cancelCta}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-black">
                            {subject.nameAr}
                          </h4>
                          <Badge variant="ink">
                            <span dir="ltr" className="tabular-telemetry">
                              #{subject.sortOrder}
                            </span>
                          </Badge>
                          <Badge variant="default">
                            <span dir="ltr" className="tabular-telemetry">
                              {subject.slug}
                            </span>
                          </Badge>
                        </div>
                        <p className="font-body text-xs font-bold">
                          {copy.common.offeringCountLabel}:{' '}
                          <span dir="ltr" className="tabular-telemetry">
                            {subject.offeringCount}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEditingSubject(subject)}
                        >
                          <Edit3
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{copy.common.editCta}</span>
                        </Button>

                        {isConfirmingDelete ? (
                          <div className="flex flex-wrap items-center gap-2 border-2 border-[var(--color-ink)] bg-[var(--color-flare-action)] px-3 py-1.5">
                            <span className="text-xs font-extrabold">
                              {copy.common.confirmDeleteLabel}
                            </span>
                            <Button
                              size="sm"
                              variant="inverted"
                              disabled={
                                busyKey === `delete-subject-${subject.id}`
                              }
                              onClick={() =>
                                void handleDeleteSubject(subject.id)
                              }
                            >
                              {busyKey === `delete-subject-${subject.id}`
                                ? copy.common.deletingLabel
                                : copy.common.confirmDeleteAction}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setConfirmDeleteSubjectId(null)}
                            >
                              {copy.common.cancelCta}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingSubjectId(null);
                              setConfirmDeleteSubjectId(subject.id);
                            }}
                          >
                            <Trash2
                              className="h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{copy.common.deleteCta}</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="admin-offerings-heading" className="space-y-4">
        <h3 id="admin-offerings-heading" className="text-lg font-black">
          {'// '}
          {copy.offerings.heading}
        </h3>

        <form
          onSubmit={(e) => void handleCreateOffering(e)}
          noValidate
          className="space-y-4 border-2 border-[var(--color-ink)] bg-[var(--color-canvas-deep)] p-4"
        >
          <h4 className="text-sm font-black">{copy.offerings.createTitle}</h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="new-offering-subject"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.offerings.subjectLabel}
              </label>
              <select
                id="new-offering-subject"
                value={newOfferingSubjectId}
                onChange={(e) => setNewOfferingSubjectId(e.target.value)}
                className={adminFieldClassName}
                required
              >
                <option value="">
                  {copy.offerings.selectSubjectPlaceholder}
                </option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="new-offering-grade"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.offerings.gradeLabel}
              </label>
              <select
                id="new-offering-grade"
                value={newOfferingGradeId}
                onChange={(e) => {
                  setNewOfferingGradeId(e.target.value);
                  setNewOfferingTrackId('');
                }}
                className={adminFieldClassName}
                required
              >
                <option value="">
                  {copy.offerings.selectGradePlaceholder}
                </option>
                {grades.map((grade) => (
                  <option key={grade.id} value={grade.id}>
                    {grade.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="new-offering-track"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.offerings.trackLabel}
              </label>
              <select
                id="new-offering-track"
                value={newOfferingTrackId}
                disabled={!newOfferingGradeId || newOfferingTracks.length === 0}
                onChange={(e) => setNewOfferingTrackId(e.target.value)}
                className={adminFieldClassName}
                required
              >
                <option value="">
                  {newOfferingGradeId && newOfferingTracks.length === 0
                    ? copy.offerings.noTracksForGradeHint
                    : copy.offerings.selectTrackPlaceholder}
                </option>
                {newOfferingTracks.map((track) => (
                  <option key={track.id} value={track.id}>
                    {track.nameAr} ({copy.common.systemLabels[track.system]})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="new-offering-sort"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.common.sortOrderLabel}
              </label>
              <input
                id="new-offering-sort"
                type="number"
                min={0}
                max={10000}
                dir="ltr"
                value={newOfferingSortOrder}
                onChange={(e) => setNewOfferingSortOrder(e.target.value)}
                className={`${adminFieldClassName} tabular-telemetry text-start`}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={busyKey === 'create-offering'}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {busyKey === 'create-offering'
                  ? copy.common.creatingLabel
                  : copy.common.createCta}
              </span>
            </Button>
          </div>
        </form>

        <div className="grid grid-cols-1 gap-3 border-2 border-[var(--color-ink)] bg-[var(--color-canvas)] p-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="filter-offerings-grade"
              className="mb-1 block text-xs font-extrabold"
            >
              {copy.offerings.filterGradeLabel}
            </label>
            <select
              id="filter-offerings-grade"
              value={filterGradeId}
              onChange={(e) => {
                setFilterGradeId(e.target.value);
                setFilterTrackId('');
              }}
              className={adminFieldClassName}
            >
              <option value="">{copy.offerings.allGradesOption}</option>
              {grades.map((grade) => (
                <option key={grade.id} value={grade.id}>
                  {grade.nameAr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-offerings-track"
              className="mb-1 block text-xs font-extrabold"
            >
              {copy.offerings.filterTrackLabel}
            </label>
            <select
              id="filter-offerings-track"
              value={filterTrackId}
              disabled={!filterGradeId || filterTracks.length === 0}
              onChange={(e) => setFilterTrackId(e.target.value)}
              className={adminFieldClassName}
            >
              <option value="">{copy.offerings.allTracksOption}</option>
              {filterTracks.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.nameAr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {visibleOfferings.length === 0 ? (
          <p className="border-2 border-[var(--color-ink)] bg-[var(--color-canvas)] p-5 font-body text-sm font-bold">
            {copy.offerings.emptyMessage}
          </p>
        ) : (
          <div className="divide-y-2 divide-[var(--color-ink)] border-2 border-[var(--color-ink)] bg-[var(--color-canvas)]">
            {visibleOfferings.map((offering) => {
              const isEditing = editingOfferingId === offering.id;
              const isConfirmingDelete =
                confirmDeleteOfferingId === offering.id;

              return (
                <article
                  key={offering.id}
                  data-testid={`offering-row-${offering.id}`}
                  className="p-4"
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) =>
                        void handleUpdateOffering(e, offering.id)
                      }
                      noValidate
                      className="space-y-3 border-2 border-[var(--color-ink)] bg-[var(--color-canvas-deep)] p-3"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <label
                            htmlFor={`edit-offering-subject-${offering.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.offerings.subjectLabel}
                          </label>
                          <select
                            id={`edit-offering-subject-${offering.id}`}
                            value={editOfferingSubjectId}
                            onChange={(e) =>
                              setEditOfferingSubjectId(e.target.value)
                            }
                            className={adminFieldClassName}
                          >
                            {subjects.map((subject) => (
                              <option key={subject.id} value={subject.id}>
                                {subject.nameAr}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-offering-grade-${offering.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.offerings.gradeLabel}
                          </label>
                          <select
                            id={`edit-offering-grade-${offering.id}`}
                            value={editOfferingGradeId}
                            onChange={(e) => {
                              setEditOfferingGradeId(e.target.value);
                              setEditOfferingTrackId('');
                            }}
                            className={adminFieldClassName}
                          >
                            {grades.map((grade) => (
                              <option key={grade.id} value={grade.id}>
                                {grade.nameAr}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-offering-track-${offering.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.offerings.trackLabel}
                          </label>
                          <select
                            id={`edit-offering-track-${offering.id}`}
                            value={editOfferingTrackId}
                            disabled={
                              !editOfferingGradeId ||
                              editOfferingTracks.length === 0
                            }
                            onChange={(e) =>
                              setEditOfferingTrackId(e.target.value)
                            }
                            className={adminFieldClassName}
                          >
                            <option value="">
                              {copy.offerings.selectTrackPlaceholder}
                            </option>
                            {editOfferingTracks.map((track) => (
                              <option key={track.id} value={track.id}>
                                {track.nameAr}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-offering-sort-${offering.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.common.sortOrderLabel}
                          </label>
                          <input
                            id={`edit-offering-sort-${offering.id}`}
                            type="number"
                            min={0}
                            max={10000}
                            dir="ltr"
                            value={editOfferingSortOrder}
                            onChange={(e) =>
                              setEditOfferingSortOrder(e.target.value)
                            }
                            className={`${adminFieldClassName} tabular-telemetry text-start`}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="submit"
                          size="sm"
                          disabled={busyKey === `edit-offering-${offering.id}`}
                        >
                          {busyKey === `edit-offering-${offering.id}`
                            ? copy.common.savingLabel
                            : copy.common.saveCta}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingOfferingId(null)}
                        >
                          {copy.common.cancelCta}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-black">
                          {offering.subject.nameAr}
                        </h4>
                        <Badge variant="default">{offering.grade.nameAr}</Badge>
                        <Badge variant="flare">{offering.track.nameAr}</Badge>
                        <Badge variant="ink">
                          <span dir="ltr" className="tabular-telemetry">
                            #{offering.sortOrder}
                          </span>
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEditingOffering(offering)}
                        >
                          <Edit3
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{copy.common.editCta}</span>
                        </Button>

                        {isConfirmingDelete ? (
                          <div className="flex flex-wrap items-center gap-2 border-2 border-[var(--color-ink)] bg-[var(--color-flare-action)] px-3 py-1.5">
                            <span className="text-xs font-extrabold">
                              {copy.common.confirmDeleteLabel}
                            </span>
                            <Button
                              size="sm"
                              variant="inverted"
                              disabled={
                                busyKey === `delete-offering-${offering.id}`
                              }
                              onClick={() =>
                                void handleDeleteOffering(offering.id)
                              }
                            >
                              {busyKey === `delete-offering-${offering.id}`
                                ? copy.common.deletingLabel
                                : copy.common.confirmDeleteAction}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setConfirmDeleteOfferingId(null)}
                            >
                              {copy.common.cancelCta}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingOfferingId(null);
                              setConfirmDeleteOfferingId(offering.id);
                            }}
                          >
                            <Trash2
                              className="h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{copy.common.deleteCta}</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
