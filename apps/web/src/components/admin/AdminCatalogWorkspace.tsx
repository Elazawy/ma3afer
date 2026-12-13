'use client';

import { useCallback, useEffect, useState } from 'react';
import type {
  AdminGradeItem,
  AdminSubjectItem,
  AdminSubjectOfferingItem,
  AdminTrackItem,
} from '@ma3afer/shared';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import {
  fetchAdminGrades,
  fetchAdminSubjectOfferings,
  fetchAdminSubjects,
  fetchAdminTracks,
} from '@/lib/api/admin-catalog';
import { cn } from '@/lib/utils';
import { GradesTracksPanel } from './GradesTracksPanel';
import { SubjectsOfferingsPanel } from './SubjectsOfferingsPanel';

interface AdminCatalogWorkspaceProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type CatalogTab = 'gradesTracks' | 'subjectsOfferings';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | {
      kind: 'ready';
      grades: AdminGradeItem[];
      tracks: AdminTrackItem[];
      subjects: AdminSubjectItem[];
      offerings: AdminSubjectOfferingItem[];
    };

export function AdminCatalogWorkspace({
  messages,
  apiBaseUrl,
}: AdminCatalogWorkspaceProps): React.JSX.Element {
  const copy = messages.adminCatalog;
  const [activeTab, setActiveTab] = useState<CatalogTab>('gradesTracks');
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCatalog = useCallback(async (): Promise<LoadState> => {
    const [gradesRes, tracksRes, subjectsRes, offeringsRes] = await Promise.all(
      [
        fetchAdminGrades({ baseUrl: apiBaseUrl }),
        fetchAdminTracks({ baseUrl: apiBaseUrl }),
        fetchAdminSubjects({ baseUrl: apiBaseUrl }),
        fetchAdminSubjectOfferings({}, { baseUrl: apiBaseUrl }),
      ],
    );

    const firstFailure = [gradesRes, tracksRes, subjectsRes, offeringsRes].find(
      (res) => !res.ok,
    );
    if (firstFailure && !firstFailure.ok) {
      return {
        kind: 'error',
        message: firstFailure.message ?? copy.common.loadError,
      };
    }

    if (!gradesRes.ok || !tracksRes.ok || !subjectsRes.ok || !offeringsRes.ok) {
      return { kind: 'error', message: copy.common.loadError };
    }

    return {
      kind: 'ready',
      grades: gradesRes.data.grades,
      tracks: tracksRes.data.tracks,
      subjects: subjectsRes.data.subjects,
      offerings: offeringsRes.data.offerings,
    };
  }, [apiBaseUrl, copy.common.loadError]);

  useEffect(() => {
    let active = true;
    void loadCatalog().then((next) => {
      if (active) {
        setState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [loadCatalog]);

  const refreshCatalog = useCallback(async () => {
    const next = await loadCatalog();
    setState(next);
  }, [loadCatalog]);

  const handleFeedback = useCallback(
    (feedback: { error?: string | null; notice?: string | null }) => {
      if (feedback.error !== undefined) {
        setActionError(feedback.error);
      }
      if (feedback.notice !== undefined) {
        setNotice(feedback.notice);
      }
    },
    [],
  );

  return (
    <section
      aria-labelledby="admin-catalog-title"
      className="space-y-6 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6"
    >
      <div className="space-y-2 border-b-2 border-[var(--color-border)] pb-4">
        <h2 id="admin-catalog-title" className="text-xl font-black">
          {'// '}
          {copy.sectionTitle}
        </h2>
        <p className="max-w-[65ch] font-body text-sm font-bold leading-relaxed">
          {copy.sectionSubtitle}
        </p>
      </div>

      {state.kind === 'loading' ? (
        <div
          role="status"
          aria-busy="true"
          className="border-2 border-[var(--color-border)] bg-[var(--color-canvas-deep)] p-5 font-body text-sm font-bold"
        >
          {copy.common.loadingMessage}
        </div>
      ) : null}

      {state.kind === 'error' ? (
        <div className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-5 text-[var(--color-cyan-display)]">
          <p role="alert" className="font-body text-sm font-bold">
            {state.message}
          </p>
          <Button
            variant="inverted"
            onClick={() => {
              setState({ kind: 'loading' });
              void refreshCatalog();
            }}
          >
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {state.kind === 'ready' ? (
        <div className="space-y-6">
          <div
            role="tablist"
            aria-label={copy.sectionTitle}
            className="flex flex-wrap gap-2 border-b-2 border-[var(--color-border)] pb-4"
          >
            <button
              type="button"
              id="admin-catalog-tab-grades-tracks"
              role="tab"
              aria-selected={activeTab === 'gradesTracks'}
              aria-controls="admin-catalog-tabpanel"
              onClick={() => {
                setActiveTab('gradesTracks');
                setActionError(null);
                setNotice(null);
              }}
              className={cn(
                'border-2 border-[var(--color-border)] px-5 py-2.5 text-sm font-black transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]',
                activeTab === 'gradesTracks'
                  ? 'bg-[var(--color-flare-slab)] text-[var(--color-cyan-display)]'
                  : 'bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-canvas-deep)]',
              )}
            >
              {copy.tabs.gradesTracks}
            </button>

            <button
              type="button"
              id="admin-catalog-tab-subjects-offerings"
              role="tab"
              aria-selected={activeTab === 'subjectsOfferings'}
              aria-controls="admin-catalog-tabpanel"
              onClick={() => {
                setActiveTab('subjectsOfferings');
                setActionError(null);
                setNotice(null);
              }}
              className={cn(
                'border-2 border-[var(--color-border)] px-5 py-2.5 text-sm font-black transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]',
                activeTab === 'subjectsOfferings'
                  ? 'bg-[var(--color-flare-slab)] text-[var(--color-cyan-display)]'
                  : 'bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-canvas-deep)]',
              )}
            >
              {copy.tabs.subjectsOfferings}
            </button>
          </div>

          {actionError ? (
            <div
              role="alert"
              className="border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-4 py-3 font-body text-sm font-bold text-[var(--color-cyan-display)]"
            >
              {actionError}
            </div>
          ) : null}

          {notice ? (
            <p
              role="status"
              className="border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] px-4 py-3 font-body text-sm font-bold text-[var(--color-on-flare)]"
            >
              {notice}
            </p>
          ) : null}

          <div
            id="admin-catalog-tabpanel"
            role="tabpanel"
            aria-labelledby={
              activeTab === 'gradesTracks'
                ? 'admin-catalog-tab-grades-tracks'
                : 'admin-catalog-tab-subjects-offerings'
            }
          >
            {activeTab === 'gradesTracks' ? (
              <GradesTracksPanel
                messages={messages}
                apiBaseUrl={apiBaseUrl}
                grades={state.grades}
                tracks={state.tracks}
                onCatalogMutated={refreshCatalog}
                onFeedback={handleFeedback}
              />
            ) : (
              <SubjectsOfferingsPanel
                messages={messages}
                apiBaseUrl={apiBaseUrl}
                grades={state.grades}
                subjects={state.subjects}
                offerings={state.offerings}
                onCatalogMutated={refreshCatalog}
                onFeedback={handleFeedback}
              />
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
