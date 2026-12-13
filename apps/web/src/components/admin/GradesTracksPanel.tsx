'use client';

import { useState } from 'react';
import {
  createGradeInputSchema,
  createTrackInputSchema,
  updateGradeInputSchema,
  updateTrackInputSchema,
  type AdminGradeItem,
  type AdminTrackItem,
  type TrackSystem,
} from '@ma3afer/shared';
import { Edit3, Link2, Plus, Unlink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import {
  associateAdminGradeTrack,
  createAdminGrade,
  createAdminTrack,
  deleteAdminGrade,
  deleteAdminTrack,
  disassociateAdminGradeTrack,
  updateAdminGrade,
  updateAdminTrack,
} from '@/lib/api/admin-catalog';
import { CatalogDeleteControl } from './CatalogDeleteControl';
import {
  adminFieldClassName,
  buildOptionalSlug,
  buildOptionalSortOrder,
  runCatalogAction,
} from './catalog-form-helpers';

interface GradesTracksPanelProps {
  messages: AppMessages;
  apiBaseUrl?: string;
  grades: readonly AdminGradeItem[];
  tracks: readonly AdminTrackItem[];
  onCatalogMutated: () => Promise<void>;
  onFeedback: (feedback: {
    error?: string | null;
    notice?: string | null;
  }) => void;
}

export function GradesTracksPanel({
  messages,
  apiBaseUrl,
  grades,
  tracks,
  onCatalogMutated,
  onFeedback,
}: GradesTracksPanelProps): React.JSX.Element {
  const copy = messages.adminCatalog;
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Create Grade form
  const [newGradeNameAr, setNewGradeNameAr] = useState('');
  const [newGradeSlug, setNewGradeSlug] = useState('');
  const [newGradeSortOrder, setNewGradeSortOrder] = useState('');

  // Edit / Delete Grade state
  const [editingGradeId, setEditingGradeId] = useState<string | null>(null);
  const [editGradeNameAr, setEditGradeNameAr] = useState('');
  const [editGradeSlug, setEditGradeSlug] = useState('');
  const [editGradeSortOrder, setEditGradeSortOrder] = useState('');
  const [confirmDeleteGradeId, setConfirmDeleteGradeId] = useState<
    string | null
  >(null);

  // Associate Track per Grade
  const [pairTrackByGrade, setPairTrackByGrade] = useState<
    Record<string, string>
  >({});

  // Create Track form
  const [newTrackNameAr, setNewTrackNameAr] = useState('');
  const [newTrackSlug, setNewTrackSlug] = useState('');
  const [newTrackSystem, setNewTrackSystem] =
    useState<TrackSystem>('GENERAL_SECONDARY');
  const [newTrackSortOrder, setNewTrackSortOrder] = useState('');

  // Edit / Delete Track state
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [editTrackNameAr, setEditTrackNameAr] = useState('');
  const [editTrackSlug, setEditTrackSlug] = useState('');
  const [editTrackSystem, setEditTrackSystem] =
    useState<TrackSystem>('GENERAL_SECONDARY');
  const [editTrackSortOrder, setEditTrackSortOrder] = useState('');
  const [confirmDeleteTrackId, setConfirmDeleteTrackId] = useState<
    string | null
  >(null);

  const handleCreateGrade = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = createGradeInputSchema.safeParse({
      nameAr: newGradeNameAr,
      slug: buildOptionalSlug(newGradeSlug),
      sortOrder: buildOptionalSortOrder(newGradeSortOrder),
    });
    if (!parsed.success) {
      onFeedback({
        error: parsed.error.issues[0]?.message ?? copy.common.actionFailedError,
        notice: null,
      });
      return;
    }

    await runCatalogAction({
      key: 'create-grade',
      setBusyKey,
      commonCopy: copy.common,
      onFeedback,
      onCatalogMutated,
      action: () => createAdminGrade(parsed.data, { baseUrl: apiBaseUrl }),
      successNotice: copy.grades.createdNotice,
      onSuccess: () => {
        setNewGradeNameAr('');
        setNewGradeSlug('');
        setNewGradeSortOrder('');
      },
    });
  };

  const startEditingGrade = (grade: AdminGradeItem) => {
    setConfirmDeleteGradeId(null);
    setEditingGradeId(grade.id);
    setEditGradeNameAr(grade.nameAr);
    setEditGradeSlug(grade.slug);
    setEditGradeSortOrder(String(grade.sortOrder));
  };

  const handleUpdateGrade = async (
    e: React.FormEvent<HTMLFormElement>,
    gradeId: string,
  ) => {
    e.preventDefault();
    const parsed = updateGradeInputSchema.safeParse({
      nameAr: editGradeNameAr,
      slug: buildOptionalSlug(editGradeSlug),
      sortOrder: buildOptionalSortOrder(editGradeSortOrder),
    });
    if (!parsed.success) {
      onFeedback({
        error: parsed.error.issues[0]?.message ?? copy.common.actionFailedError,
        notice: null,
      });
      return;
    }

    await runCatalogAction({
      key: `edit-grade-${gradeId}`,
      setBusyKey,
      commonCopy: copy.common,
      onFeedback,
      onCatalogMutated,
      action: () =>
        updateAdminGrade(gradeId, parsed.data, { baseUrl: apiBaseUrl }),
      successNotice: copy.grades.updatedNotice,
      onSuccess: () => setEditingGradeId(null),
    });
  };

  const handleDeleteGrade = (gradeId: string) =>
    runCatalogAction({
      key: `delete-grade-${gradeId}`,
      setBusyKey,
      commonCopy: copy.common,
      onFeedback,
      onCatalogMutated,
      action: () => deleteAdminGrade(gradeId, { baseUrl: apiBaseUrl }),
      successNotice: copy.grades.deletedNotice,
      onSuccess: () => setConfirmDeleteGradeId(null),
      onFailure: () => setConfirmDeleteGradeId(null),
    });

  const handleAssociateTrack = async (
    e: React.FormEvent<HTMLFormElement>,
    gradeId: string,
  ) => {
    e.preventDefault();
    const trackId = pairTrackByGrade[gradeId];
    if (!trackId) {
      return;
    }

    await runCatalogAction({
      key: `pair-${gradeId}`,
      setBusyKey,
      commonCopy: copy.common,
      onFeedback,
      onCatalogMutated,
      action: () =>
        associateAdminGradeTrack(gradeId, { trackId }, { baseUrl: apiBaseUrl }),
      successNotice: copy.grades.pairedNotice,
      onSuccess: () =>
        setPairTrackByGrade((prev) => ({ ...prev, [gradeId]: '' })),
    });
  };

  const handleDisassociateTrack = (gradeId: string, trackId: string) =>
    runCatalogAction({
      key: `unpair-${gradeId}-${trackId}`,
      setBusyKey,
      commonCopy: copy.common,
      onFeedback,
      onCatalogMutated,
      action: () =>
        disassociateAdminGradeTrack(gradeId, trackId, { baseUrl: apiBaseUrl }),
      successNotice: copy.grades.disassociatedNotice,
    });

  const handleCreateTrack = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = createTrackInputSchema.safeParse({
      nameAr: newTrackNameAr,
      slug: buildOptionalSlug(newTrackSlug),
      system: newTrackSystem,
      sortOrder: buildOptionalSortOrder(newTrackSortOrder),
    });
    if (!parsed.success) {
      onFeedback({
        error: parsed.error.issues[0]?.message ?? copy.common.actionFailedError,
        notice: null,
      });
      return;
    }

    await runCatalogAction({
      key: 'create-track',
      setBusyKey,
      commonCopy: copy.common,
      onFeedback,
      onCatalogMutated,
      action: () => createAdminTrack(parsed.data, { baseUrl: apiBaseUrl }),
      successNotice: copy.tracks.createdNotice,
      onSuccess: () => {
        setNewTrackNameAr('');
        setNewTrackSlug('');
        setNewTrackSortOrder('');
      },
    });
  };

  const startEditingTrack = (track: AdminTrackItem) => {
    setConfirmDeleteTrackId(null);
    setEditingTrackId(track.id);
    setEditTrackNameAr(track.nameAr);
    setEditTrackSlug(track.slug);
    setEditTrackSystem(track.system);
    setEditTrackSortOrder(String(track.sortOrder));
  };

  const handleUpdateTrack = async (
    e: React.FormEvent<HTMLFormElement>,
    trackId: string,
  ) => {
    e.preventDefault();
    const parsed = updateTrackInputSchema.safeParse({
      nameAr: editTrackNameAr,
      slug: buildOptionalSlug(editTrackSlug),
      system: editTrackSystem,
      sortOrder: buildOptionalSortOrder(editTrackSortOrder),
    });
    if (!parsed.success) {
      onFeedback({
        error: parsed.error.issues[0]?.message ?? copy.common.actionFailedError,
        notice: null,
      });
      return;
    }

    await runCatalogAction({
      key: `edit-track-${trackId}`,
      setBusyKey,
      commonCopy: copy.common,
      onFeedback,
      onCatalogMutated,
      action: () =>
        updateAdminTrack(trackId, parsed.data, { baseUrl: apiBaseUrl }),
      successNotice: copy.tracks.updatedNotice,
      onSuccess: () => setEditingTrackId(null),
    });
  };

  const handleDeleteTrack = (trackId: string) =>
    runCatalogAction({
      key: `delete-track-${trackId}`,
      setBusyKey,
      commonCopy: copy.common,
      onFeedback,
      onCatalogMutated,
      action: () => deleteAdminTrack(trackId, { baseUrl: apiBaseUrl }),
      successNotice: copy.tracks.deletedNotice,
      onSuccess: () => setConfirmDeleteTrackId(null),
      onFailure: () => setConfirmDeleteTrackId(null),
    });

  return (
    <div className="space-y-8">
      <section aria-labelledby="admin-grades-heading" className="space-y-4">
        <h3 id="admin-grades-heading" className="text-lg font-black">
          {'// '}
          {copy.grades.heading}
        </h3>

        <form
          onSubmit={(e) => void handleCreateGrade(e)}
          noValidate
          className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4"
        >
          <h4 className="text-sm font-black">{copy.grades.createTitle}</h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="new-grade-name"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.common.nameArLabel}
              </label>
              <input
                id="new-grade-name"
                type="text"
                value={newGradeNameAr}
                onChange={(e) => setNewGradeNameAr(e.target.value)}
                placeholder={copy.grades.namePlaceholder}
                className={adminFieldClassName}
                required
              />
            </div>

            <div>
              <label
                htmlFor="new-grade-slug"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.common.slugLabel}
              </label>
              <input
                id="new-grade-slug"
                type="text"
                dir="ltr"
                value={newGradeSlug}
                onChange={(e) => setNewGradeSlug(e.target.value)}
                placeholder={copy.common.slugPlaceholder}
                className={`${adminFieldClassName} tabular-telemetry text-start`}
              />
              <p className="mt-1 font-body text-xs font-bold">
                {copy.common.slugHint}
              </p>
            </div>

            <div>
              <label
                htmlFor="new-grade-sort"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.common.sortOrderLabel}
              </label>
              <input
                id="new-grade-sort"
                type="number"
                min={0}
                max={10000}
                dir="ltr"
                value={newGradeSortOrder}
                onChange={(e) => setNewGradeSortOrder(e.target.value)}
                className={`${adminFieldClassName} tabular-telemetry text-start`}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={busyKey === 'create-grade'}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {busyKey === 'create-grade'
                  ? copy.common.creatingLabel
                  : copy.common.createCta}
              </span>
            </Button>
          </div>
        </form>

        {grades.length === 0 ? (
          <p className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-5 font-body text-sm font-bold">
            {copy.grades.emptyMessage}
          </p>
        ) : (
          <div className="divide-y-2 divide-[var(--color-border)] border-2 border-[var(--color-border)] bg-[var(--color-canvas)]">
            {grades.map((grade) => {
              const pairedIds = new Set(grade.tracks.map((t) => t.id));
              const availableTracks = tracks.filter(
                (track) => !pairedIds.has(track.id),
              );
              const isEditing = editingGradeId === grade.id;
              const isConfirmingDelete = confirmDeleteGradeId === grade.id;

              return (
                <article
                  key={grade.id}
                  data-testid={`grade-row-${grade.id}`}
                  className="space-y-4 p-4"
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => void handleUpdateGrade(e, grade.id)}
                      noValidate
                      className="space-y-3 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-3"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label
                            htmlFor={`edit-grade-name-${grade.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.common.nameArLabel}
                          </label>
                          <input
                            id={`edit-grade-name-${grade.id}`}
                            type="text"
                            value={editGradeNameAr}
                            onChange={(e) => setEditGradeNameAr(e.target.value)}
                            className={adminFieldClassName}
                            required
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-grade-slug-${grade.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.common.slugLabel}
                          </label>
                          <input
                            id={`edit-grade-slug-${grade.id}`}
                            type="text"
                            dir="ltr"
                            value={editGradeSlug}
                            onChange={(e) => setEditGradeSlug(e.target.value)}
                            className={`${adminFieldClassName} tabular-telemetry text-start`}
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-grade-sort-${grade.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.common.sortOrderLabel}
                          </label>
                          <input
                            id={`edit-grade-sort-${grade.id}`}
                            type="number"
                            min={0}
                            max={10000}
                            dir="ltr"
                            value={editGradeSortOrder}
                            onChange={(e) =>
                              setEditGradeSortOrder(e.target.value)
                            }
                            className={`${adminFieldClassName} tabular-telemetry text-start`}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="submit"
                          size="sm"
                          disabled={busyKey === `edit-grade-${grade.id}`}
                        >
                          {busyKey === `edit-grade-${grade.id}`
                            ? copy.common.savingLabel
                            : copy.common.saveCta}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingGradeId(null)}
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
                            {grade.nameAr}
                          </h4>
                          <Badge variant="ink">
                            <span dir="ltr" className="tabular-telemetry">
                              #{grade.sortOrder}
                            </span>
                          </Badge>
                          <Badge variant="default">
                            <span dir="ltr" className="tabular-telemetry">
                              {grade.slug}
                            </span>
                          </Badge>
                        </div>
                        <p className="font-body text-xs font-bold">
                          {copy.common.studentCountLabel}:{' '}
                          <span dir="ltr" className="tabular-telemetry">
                            {grade.studentCount}
                          </span>{' '}
                          · {copy.common.offeringCountLabel}:{' '}
                          <span dir="ltr" className="tabular-telemetry">
                            {grade.subjectOfferingCount}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEditingGrade(grade)}
                        >
                          <Edit3
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{copy.common.editCta}</span>
                        </Button>

                        <CatalogDeleteControl
                          commonCopy={copy.common}
                          confirming={isConfirmingDelete}
                          deleting={busyKey === `delete-grade-${grade.id}`}
                          onStartConfirm={() => {
                            setEditingGradeId(null);
                            setConfirmDeleteGradeId(grade.id);
                          }}
                          onCancelConfirm={() => setConfirmDeleteGradeId(null)}
                          onConfirmDelete={() =>
                            void handleDeleteGrade(grade.id)
                          }
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-3 border-t-2 border-[var(--color-border)] pt-3">
                    <p className="text-xs font-black">
                      {copy.grades.pairedTracksLabel}
                    </p>

                    {grade.tracks.length === 0 ? (
                      <p className="font-body text-xs font-bold">
                        {copy.grades.noPairedTracks}
                      </p>
                    ) : (
                      <ul className="flex flex-wrap gap-2">
                        {grade.tracks.map((track) => (
                          <li
                            key={track.id}
                            className="flex flex-wrap items-center gap-2 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] px-3 py-1.5"
                          >
                            <span className="text-xs font-black">
                              {track.nameAr}
                            </span>
                            <Badge variant="flare">
                              {copy.common.systemLabels[track.system]}
                            </Badge>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={
                                busyKey === `unpair-${grade.id}-${track.id}`
                              }
                              onClick={() =>
                                void handleDisassociateTrack(grade.id, track.id)
                              }
                            >
                              <Unlink
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{copy.grades.disassociateCta}</span>
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}

                    {availableTracks.length === 0 ? (
                      <p className="font-body text-xs font-bold">
                        {copy.grades.allTracksPairedHint}
                      </p>
                    ) : (
                      <form
                        onSubmit={(e) => void handleAssociateTrack(e, grade.id)}
                        className="flex flex-wrap items-end gap-2"
                      >
                        <div className="min-w-52 flex-1">
                          <label
                            htmlFor={`pair-track-${grade.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.grades.associateTrackLabel}
                          </label>
                          <select
                            id={`pair-track-${grade.id}`}
                            value={pairTrackByGrade[grade.id] ?? ''}
                            onChange={(e) =>
                              setPairTrackByGrade((prev) => ({
                                ...prev,
                                [grade.id]: e.target.value,
                              }))
                            }
                            className={adminFieldClassName}
                          >
                            <option value="">
                              {copy.grades.selectTrackPlaceholder}
                            </option>
                            {availableTracks.map((track) => (
                              <option key={track.id} value={track.id}>
                                {track.nameAr} (
                                {copy.common.systemLabels[track.system]})
                              </option>
                            ))}
                          </select>
                        </div>

                        <Button
                          type="submit"
                          size="sm"
                          disabled={
                            !pairTrackByGrade[grade.id] ||
                            busyKey === `pair-${grade.id}`
                          }
                        >
                          <Link2
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {busyKey === `pair-${grade.id}`
                              ? copy.grades.associatingLabel
                              : copy.grades.associateCta}
                          </span>
                        </Button>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="admin-tracks-heading" className="space-y-4">
        <h3 id="admin-tracks-heading" className="text-lg font-black">
          {'// '}
          {copy.tracks.heading}
        </h3>

        <form
          onSubmit={(e) => void handleCreateTrack(e)}
          noValidate
          className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-4"
        >
          <h4 className="text-sm font-black">{copy.tracks.createTitle}</h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="new-track-name"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.common.nameArLabel}
              </label>
              <input
                id="new-track-name"
                type="text"
                value={newTrackNameAr}
                onChange={(e) => setNewTrackNameAr(e.target.value)}
                placeholder={copy.tracks.namePlaceholder}
                className={adminFieldClassName}
                required
              />
            </div>

            <div>
              <label
                htmlFor="new-track-system"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.common.systemLabel}
              </label>
              <select
                id="new-track-system"
                value={newTrackSystem}
                onChange={(e) =>
                  setNewTrackSystem(e.target.value as TrackSystem)
                }
                className={adminFieldClassName}
              >
                <option value="GENERAL_SECONDARY">
                  {copy.common.systemLabels.GENERAL_SECONDARY}
                </option>
                <option value="BACCALAUREATE">
                  {copy.common.systemLabels.BACCALAUREATE}
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="new-track-slug"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.common.slugLabel}
              </label>
              <input
                id="new-track-slug"
                type="text"
                dir="ltr"
                value={newTrackSlug}
                onChange={(e) => setNewTrackSlug(e.target.value)}
                placeholder={copy.common.slugPlaceholder}
                className={`${adminFieldClassName} tabular-telemetry text-start`}
              />
            </div>

            <div>
              <label
                htmlFor="new-track-sort"
                className="mb-1 block text-xs font-extrabold"
              >
                {copy.common.sortOrderLabel}
              </label>
              <input
                id="new-track-sort"
                type="number"
                min={0}
                max={10000}
                dir="ltr"
                value={newTrackSortOrder}
                onChange={(e) => setNewTrackSortOrder(e.target.value)}
                className={`${adminFieldClassName} tabular-telemetry text-start`}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={busyKey === 'create-track'}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {busyKey === 'create-track'
                  ? copy.common.creatingLabel
                  : copy.common.createCta}
              </span>
            </Button>
          </div>
        </form>

        {tracks.length === 0 ? (
          <p className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-5 font-body text-sm font-bold">
            {copy.tracks.emptyMessage}
          </p>
        ) : (
          <div className="divide-y-2 divide-[var(--color-border)] border-2 border-[var(--color-border)] bg-[var(--color-canvas)]">
            {tracks.map((track) => {
              const isEditing = editingTrackId === track.id;
              const isConfirmingDelete = confirmDeleteTrackId === track.id;

              return (
                <article
                  key={track.id}
                  data-testid={`track-row-${track.id}`}
                  className="p-4"
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => void handleUpdateTrack(e, track.id)}
                      noValidate
                      className="space-y-3 border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-3"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <label
                            htmlFor={`edit-track-name-${track.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.common.nameArLabel}
                          </label>
                          <input
                            id={`edit-track-name-${track.id}`}
                            type="text"
                            value={editTrackNameAr}
                            onChange={(e) => setEditTrackNameAr(e.target.value)}
                            className={adminFieldClassName}
                            required
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-track-system-${track.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.common.systemLabel}
                          </label>
                          <select
                            id={`edit-track-system-${track.id}`}
                            value={editTrackSystem}
                            onChange={(e) =>
                              setEditTrackSystem(e.target.value as TrackSystem)
                            }
                            className={adminFieldClassName}
                          >
                            <option value="GENERAL_SECONDARY">
                              {copy.common.systemLabels.GENERAL_SECONDARY}
                            </option>
                            <option value="BACCALAUREATE">
                              {copy.common.systemLabels.BACCALAUREATE}
                            </option>
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-track-slug-${track.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.common.slugLabel}
                          </label>
                          <input
                            id={`edit-track-slug-${track.id}`}
                            type="text"
                            dir="ltr"
                            value={editTrackSlug}
                            onChange={(e) => setEditTrackSlug(e.target.value)}
                            className={`${adminFieldClassName} tabular-telemetry text-start`}
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-track-sort-${track.id}`}
                            className="mb-1 block text-xs font-extrabold"
                          >
                            {copy.common.sortOrderLabel}
                          </label>
                          <input
                            id={`edit-track-sort-${track.id}`}
                            type="number"
                            min={0}
                            max={10000}
                            dir="ltr"
                            value={editTrackSortOrder}
                            onChange={(e) =>
                              setEditTrackSortOrder(e.target.value)
                            }
                            className={`${adminFieldClassName} tabular-telemetry text-start`}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="submit"
                          size="sm"
                          disabled={busyKey === `edit-track-${track.id}`}
                        >
                          {busyKey === `edit-track-${track.id}`
                            ? copy.common.savingLabel
                            : copy.common.saveCta}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingTrackId(null)}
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
                            {track.nameAr}
                          </h4>
                          <Badge variant="flare">
                            {copy.common.systemLabels[track.system]}
                          </Badge>
                          <Badge variant="ink">
                            <span dir="ltr" className="tabular-telemetry">
                              #{track.sortOrder}
                            </span>
                          </Badge>
                          <Badge variant="default">
                            <span dir="ltr" className="tabular-telemetry">
                              {track.slug}
                            </span>
                          </Badge>
                        </div>
                        <p className="font-body text-xs font-bold">
                          {copy.common.gradeCountLabel}:{' '}
                          <span dir="ltr" className="tabular-telemetry">
                            {track.gradeCount}
                          </span>{' '}
                          · {copy.common.studentCountLabel}:{' '}
                          <span dir="ltr" className="tabular-telemetry">
                            {track.studentCount}
                          </span>{' '}
                          · {copy.common.offeringCountLabel}:{' '}
                          <span dir="ltr" className="tabular-telemetry">
                            {track.subjectOfferingCount}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEditingTrack(track)}
                        >
                          <Edit3
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{copy.common.editCta}</span>
                        </Button>

                        <CatalogDeleteControl
                          commonCopy={copy.common}
                          confirming={isConfirmingDelete}
                          deleting={busyKey === `delete-track-${track.id}`}
                          onStartConfirm={() => {
                            setEditingTrackId(null);
                            setConfirmDeleteTrackId(track.id);
                          }}
                          onCancelConfirm={() => setConfirmDeleteTrackId(null)}
                          onConfirmDelete={() =>
                            void handleDeleteTrack(track.id)
                          }
                        />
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
