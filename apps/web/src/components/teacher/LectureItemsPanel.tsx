'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type BunnyDirectUploadAuthorization,
  type BunnyStorageDirectUploadAuthorization,
  type CourseLecture,
  type CourseSection,
  type TeacherAttachmentAccessResponse,
  type TeacherVideoPlaybackResponse,
} from '@ma3afer/shared';
import { ClipboardCheck, Film, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  authorizeTeacherAttachmentAccess,
  authorizeTeacherVideoPlayback,
  completeLectureAttachmentUpload,
  completeLectureVideoUpload,
  createLectureAttachmentItem,
  createLectureVideoItem,
  failLectureAttachmentUpload,
  failLectureVideoUpload,
  fetchTeacherCourse,
  reorderLectureItems,
  retryLectureAttachmentUpload,
  retryLectureVideoUpload,
  syncLectureVideoStatus,
  type LectureItemMutationApiResult,
} from '@/lib/api/teacher-courses';
import { uploadPdfToBunnyStorage } from '@/lib/media/bunny-storage-upload';
import { uploadVideoToBunnyTus } from '@/lib/media/bunny-tus-upload';
import type { DirectMediaUploadResult } from '@/lib/media/media-upload-types';
import { swapOrderIds } from './course-outline-helpers';
import { LectureAttachmentItemRow } from './LectureAttachmentItemRow';
import { LectureQuizEditorForm } from './LectureQuizEditorForm';
import { LectureQuizItemRow } from './LectureQuizItemRow';
import { LectureVideoItemRow } from './LectureVideoItemRow';
import { LectureItemUploadForm } from './LectureItemUploadForm';
import {
  pdfChecksumSha256,
  mapLectureAttachmentApiError,
  validateSelectedPdfFile,
  type AttachmentOutlineCopy,
} from './lecture-attachment-helpers';
import type { QuizOutlineCopy } from './lecture-quiz-helpers';
import { useLectureQuizActions } from './use-lecture-quiz-actions';
import {
  generateClientUploadId,
  mapLectureVideoApiError,
  mergeSyncedLectureItem,
  validateSelectedVideoFile,
  type VideoOutlineCopy,
} from './lecture-video-helpers';

const AUTO_SYNC_INTERVAL_MS = 5000;

interface LectureItemsPanelProps {
  courseId: string;
  sectionId: string;
  lecture: CourseLecture;
  isDraft: boolean;
  busy: boolean;
  copy: VideoOutlineCopy;
  attachmentsCopy: AttachmentOutlineCopy;
  quizzesCopy: QuizOutlineCopy;
  apiBaseUrl?: string;
  onOutlineChange: (
    updater:
      CourseSection[] | ((prevSections: CourseSection[]) => CourseSection[]),
  ) => void;
}

export function LectureItemsPanel({
  courseId,
  sectionId,
  lecture,
  isDraft,
  busy,
  copy,
  attachmentsCopy,
  quizzesCopy,
  apiBaseUrl,
  onOutlineChange,
}: LectureItemsPanelProps): React.JSX.Element {
  const [retryingItemId, setRetryingItemId] = useState<string | null>(null);
  const [syncingItemId, setSyncingItemId] = useState<string | null>(null);
  const [loadingPlaybackItemId, setLoadingPlaybackItemId] = useState<
    string | null
  >(null);

  const [retryingPdfItemId, setRetryingPdfItemId] = useState<string | null>(
    null,
  );
  const [pdfError, setPdfError] = useState<{
    itemId: string;
    message: string;
  } | null>(null);
  const [openingPdfItemId, setOpeningPdfItemId] = useState<string | null>(null);
  const [activePdfAccess, setActivePdfAccess] = useState<{
    itemId: string;
    access: TeacherAttachmentAccessResponse;
  } | null>(null);

  const [reordering, setReordering] = useState(false);

  const [uploadProgressByItem, setUploadProgressByItem] = useState<
    Record<string, number>
  >({});
  const [activePreview, setActivePreview] = useState<{
    itemId: string;
    playback: TeacherVideoPlaybackResponse;
  } | null>(null);
  const [panelNotice, setPanelNotice] = useState<string | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const activeControllersRef = useRef(new Map<string, AbortController>());
  const autoSyncInFlightRef = useRef(false);
  useEffect(() => {
    isMountedRef.current = true;
    const controllers = activeControllersRef.current;
    return () => {
      isMountedRef.current = false;
      for (const controller of controllers.values()) {
        controller.abort();
      }
      controllers.clear();
    };
  }, []);

  const clearUploadProgress = useCallback((itemId: string) => {
    setUploadProgressByItem((prev) => {
      if (!(itemId in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
  }, []);

  const runTrackedDirectUpload = useCallback(
    async (params: {
      itemId: string;
      performUpload: (controls: {
        signal: AbortSignal;
        onProgress: (percent: number) => void;
      }) => Promise<DirectMediaUploadResult>;
      completeUpload: () => Promise<LectureItemMutationApiResult>;
      failUpload: () => Promise<LectureItemMutationApiResult>;
      mapCompleteError: (
        result: Extract<LectureItemMutationApiResult, { ok: false }>,
      ) => string;
      onError: (message: string) => void;
      uploadedNotice: string;
      abortedError: string;
      directUploadFailedError: string;
    }): Promise<void> => {
      const controller = new AbortController();
      activeControllersRef.current.set(params.itemId, controller);
      setUploadProgressByItem((prev) => ({ ...prev, [params.itemId]: 0 }));

      try {
        const uploadResult = await params.performUpload({
          signal: controller.signal,
          onProgress: (percent) => {
            if (!isMountedRef.current) {
              return;
            }
            setUploadProgressByItem((prev) => ({
              ...prev,
              [params.itemId]: percent,
            }));
          },
        });

        if (!isMountedRef.current) {
          return;
        }

        if (uploadResult.ok) {
          const completeResult = await params.completeUpload();
          if (!isMountedRef.current) {
            return;
          }
          if (!completeResult.ok) {
            params.onError(params.mapCompleteError(completeResult));
            // Server-side verification (e.g. Bunny Storage HEAD) may mark UPLOADING -> FAILED when returning 4xx.
            const refreshed = await fetchTeacherCourse(courseId, {
              baseUrl: apiBaseUrl,
            });
            if (isMountedRef.current && refreshed?.state === 'ok') {
              onOutlineChange(refreshed.data.sections);
            }
            return;
          }
          onOutlineChange(completeResult.data.sections);
          setPanelNotice(params.uploadedNotice);
          return;
        }

        if (uploadResult.reason === 'aborted') {
          params.onError(params.abortedError);
          return;
        }

        const failResult = await params.failUpload();
        if (!isMountedRef.current) {
          return;
        }
        if (failResult.ok) {
          onOutlineChange(failResult.data.sections);
        }
        if (!failResult.ok && failResult.status === 409) {
          params.onError(params.mapCompleteError(failResult));
        } else if (
          !failResult.ok ||
          !failResult.data.item.attachment?.failureCode
        ) {
          params.onError(params.directUploadFailedError);
        }
      } finally {
        activeControllersRef.current.delete(params.itemId);
        if (isMountedRef.current) {
          clearUploadProgress(params.itemId);
        }
      }
    },
    [apiBaseUrl, clearUploadProgress, courseId, onOutlineChange],
  );

  const executeDirectTusUpload = useCallback(
    (params: {
      itemId: string;
      title: string;
      file: File;
      mimeType: string;
      authorization: BunnyDirectUploadAuthorization;
    }): Promise<void> =>
      runTrackedDirectUpload({
        itemId: params.itemId,
        performUpload: ({ signal, onProgress }) =>
          uploadVideoToBunnyTus({
            file: params.file,
            title: params.title,
            authorization: params.authorization,
            fileName: params.file.name,
            filetype: params.mimeType,
            signal,
            onProgress,
          }),
        completeUpload: () =>
          completeLectureVideoUpload(
            courseId,
            sectionId,
            lecture.id,
            params.itemId,
            { baseUrl: apiBaseUrl },
          ),
        failUpload: () =>
          failLectureVideoUpload(
            courseId,
            sectionId,
            lecture.id,
            params.itemId,
            { reason: copy.errors.directUploadFailed },
            { baseUrl: apiBaseUrl },
          ),
        mapCompleteError: (result) => mapLectureVideoApiError(result, copy),
        onError: setPanelError,
        uploadedNotice: copy.notices.uploadedToProcessing,
        abortedError: copy.errors.uploadAborted,
        directUploadFailedError: copy.errors.directUploadFailed,
      }),
    [apiBaseUrl, copy, courseId, lecture.id, runTrackedDirectUpload, sectionId],
  );

  const executeDirectPdfUpload = useCallback(
    (params: {
      itemId: string;
      file: File;
      attemptId: string;
      authorization: BunnyStorageDirectUploadAuthorization;
    }): Promise<void> =>
      runTrackedDirectUpload({
        itemId: params.itemId,
        performUpload: ({ signal, onProgress }) =>
          uploadPdfToBunnyStorage({
            file: params.file,
            authorization: params.authorization,
            signal,
            onProgress,
          }),
        completeUpload: () =>
          completeLectureAttachmentUpload(
            courseId,
            sectionId,
            lecture.id,
            params.itemId,
            { attemptId: params.attemptId },
            { baseUrl: apiBaseUrl },
          ),
        failUpload: () =>
          failLectureAttachmentUpload(
            courseId,
            sectionId,
            lecture.id,
            params.itemId,
            { attemptId: params.attemptId },
            { baseUrl: apiBaseUrl },
          ),
        mapCompleteError: (result) =>
          mapLectureAttachmentApiError(result, attachmentsCopy),
        onError: (message) => setPdfError({ itemId: params.itemId, message }),
        uploadedNotice: attachmentsCopy.notices.uploadedReady,
        abortedError: attachmentsCopy.errors.uploadAborted,
        directUploadFailedError: attachmentsCopy.errors.directUploadFailed,
      }),
    [
      apiBaseUrl,
      attachmentsCopy,
      courseId,
      lecture.id,
      runTrackedDirectUpload,
      sectionId,
    ],
  );

  const processingItemIdsKey = useMemo(
    () =>
      lecture.items
        .filter((item) => item.video?.status === 'PROCESSING')
        .map((item) => item.id)
        .join(','),
    [lecture.items],
  );

  useEffect(() => {
    if (!processingItemIdsKey) {
      return;
    }
    const itemIds = processingItemIdsKey.split(',').filter(Boolean);
    const interval = setInterval(() => {
      if (autoSyncInFlightRef.current || !isMountedRef.current) {
        return;
      }
      autoSyncInFlightRef.current = true;
      void (async () => {
        try {
          for (const itemId of itemIds) {
            if (!isMountedRef.current) {
              return;
            }
            const res = await syncLectureVideoStatus(
              courseId,
              sectionId,
              lecture.id,
              itemId,
              { baseUrl: apiBaseUrl },
            );
            if (!isMountedRef.current) {
              return;
            }
            if (res.ok) {
              const syncedItem = res.data.item;
              onOutlineChange((prevSections) =>
                mergeSyncedLectureItem(prevSections, syncedItem),
              );
            }
          }
        } finally {
          autoSyncInFlightRef.current = false;
        }
      })();
    }, AUTO_SYNC_INTERVAL_MS);

    return () => {
      clearInterval(interval);
    };
  }, [
    apiBaseUrl,
    courseId,
    lecture.id,
    onOutlineChange,
    processingItemIdsKey,
    sectionId,
  ]);

  const clearFeedback = useCallback(() => {
    setPanelNotice(null);
    setPanelError(null);
  }, []);

  const quizActions = useLectureQuizActions({
    courseId,
    sectionId,
    lectureId: lecture.id,
    apiBaseUrl,
    quizzesCopy,
    isMountedRef,
    onOutlineChange,
    onNotice: setPanelNotice,
    onClearFeedback: clearFeedback,
  });

  const handleRetryFileSelected = async (itemId: string, file: File) => {
    if (!isDraft || busy || retryingItemId) {
      return;
    }

    setPanelError(null);
    setPanelNotice(null);

    const fileCheck = validateSelectedVideoFile(file, copy);
    if (!fileCheck.ok) {
      setPanelError(fileCheck.error);
      return;
    }

    setRetryingItemId(itemId);
    let uploadData: {
      itemId: string;
      title: string;
      mimeType: string;
      authorization: BunnyDirectUploadAuthorization;
    } | null = null;
    try {
      const retryResult = await retryLectureVideoUpload(
        courseId,
        sectionId,
        lecture.id,
        itemId,
        {
          fileName: file.name,
          mimeType: fileCheck.mimeType,
          fileSizeBytes: fileCheck.fileSizeBytes,
          clientUploadId: generateClientUploadId(),
        },
        { baseUrl: apiBaseUrl },
      );

      if (!isMountedRef.current) {
        return;
      }

      if (!retryResult.ok) {
        setPanelError(mapLectureVideoApiError(retryResult, copy));
        return;
      }

      onOutlineChange(retryResult.data.sections);
      if (activePreview?.itemId === itemId) {
        setActivePreview(null);
      }

      uploadData = {
        itemId: retryResult.data.item.id,
        title: retryResult.data.item.title,
        mimeType: fileCheck.mimeType,
        authorization: retryResult.data.upload,
      };
    } finally {
      if (isMountedRef.current) {
        setRetryingItemId(null);
      }
    }

    if (uploadData) {
      await executeDirectTusUpload({
        ...uploadData,
        file,
      });
    }
  };

  const handleSyncStatus = async (itemId: string) => {
    if (syncingItemId) {
      return;
    }
    setPanelError(null);
    setPanelNotice(null);
    setSyncingItemId(itemId);
    try {
      const result = await syncLectureVideoStatus(
        courseId,
        sectionId,
        lecture.id,
        itemId,
        { baseUrl: apiBaseUrl },
      );
      if (!isMountedRef.current) {
        return;
      }
      if (!result.ok) {
        setPanelError(mapLectureVideoApiError(result, copy));
        return;
      }
      onOutlineChange(result.data.sections);
      setPanelNotice(copy.notices.statusSynced);
    } finally {
      if (isMountedRef.current) {
        setSyncingItemId(null);
      }
    }
  };

  const handlePreviewPlayback = async (itemId: string) => {
    if (activePreview?.itemId === itemId) {
      setActivePreview(null);
      return;
    }
    if (loadingPlaybackItemId) {
      return;
    }
    setPanelError(null);
    setLoadingPlaybackItemId(itemId);
    try {
      const result = await authorizeTeacherVideoPlayback(
        courseId,
        sectionId,
        lecture.id,
        itemId,
        { baseUrl: apiBaseUrl },
      );
      if (!isMountedRef.current) {
        return;
      }
      if (!result.ok) {
        setPanelError(mapLectureVideoApiError(result, copy));
        return;
      }
      setActivePreview({ itemId, playback: result.data });
    } finally {
      if (isMountedRef.current) {
        setLoadingPlaybackItemId(null);
      }
    }
  };

  const handleRetryPdfFileSelected = async (itemId: string, file: File) => {
    if (!isDraft || busy || retryingPdfItemId) {
      return;
    }

    setPanelError(null);
    setPdfError(null);
    setPanelNotice(null);

    const fileCheck = validateSelectedPdfFile(file, attachmentsCopy);
    if (!fileCheck.ok) {
      setPdfError({ itemId, message: fileCheck.error });
      return;
    }

    setRetryingPdfItemId(itemId);
    let uploadData: {
      itemId: string;
      attemptId: string;
      authorization: BunnyStorageDirectUploadAuthorization;
    } | null = null;
    try {
      const checksumSha256 = await pdfChecksumSha256(file).catch(() => null);
      if (!isMountedRef.current) return;
      if (!checksumSha256) {
        setPdfError({ itemId, message: attachmentsCopy.errors.fileReadFailed });
        return;
      }
      const retryResult = await retryLectureAttachmentUpload(
        courseId,
        sectionId,
        lecture.id,
        itemId,
        {
          checksumSha256,
          fileName: file.name,
          mimeType: fileCheck.mimeType,
          fileSizeBytes: fileCheck.fileSizeBytes,
          clientUploadId: generateClientUploadId(),
        },
        { baseUrl: apiBaseUrl },
      );

      if (!isMountedRef.current) {
        return;
      }

      if (!retryResult.ok) {
        setPdfError({
          itemId,
          message: mapLectureAttachmentApiError(retryResult, attachmentsCopy),
        });
        return;
      }

      onOutlineChange(retryResult.data.sections);
      if (activePdfAccess?.itemId === itemId) {
        setActivePdfAccess(null);
      }

      uploadData = {
        attemptId: retryResult.data.attemptId,
        itemId: retryResult.data.item.id,
        authorization: retryResult.data.upload,
      };
    } finally {
      if (isMountedRef.current) {
        setRetryingPdfItemId(null);
      }
    }

    if (uploadData) {
      await executeDirectPdfUpload({
        ...uploadData,
        file,
      });
    }
  };

  const handleOpenAttachment = async (itemId: string) => {
    if (openingPdfItemId) {
      return;
    }
    setPanelError(null);
    setPdfError(null);
    setOpeningPdfItemId(itemId);
    try {
      const result = await authorizeTeacherAttachmentAccess(
        courseId,
        sectionId,
        lecture.id,
        itemId,
        { baseUrl: apiBaseUrl },
      );
      if (!isMountedRef.current) {
        return;
      }
      if (!result.ok) {
        setPdfError({
          itemId,
          message: mapLectureAttachmentApiError(result, attachmentsCopy),
        });
        return;
      }
      setActivePdfAccess({ itemId, access: result.data });
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(result.data.url, '_blank', 'noopener,noreferrer');
      }
    } finally {
      if (isMountedRef.current) {
        setOpeningPdfItemId(null);
      }
    }
  };

  const handleReorderItem = async (index: number, direction: 'up' | 'down') => {
    if (!isDraft || busy || reordering) {
      return;
    }
    const nextIds = swapOrderIds(
      lecture.items.map((item) => item.id),
      index,
      direction,
    );
    if (!nextIds) {
      return;
    }

    setPanelError(null);
    setPanelNotice(null);
    setReordering(true);
    try {
      const result = await reorderLectureItems(
        courseId,
        sectionId,
        lecture.id,
        { itemIds: nextIds },
        { baseUrl: apiBaseUrl },
      );
      if (!isMountedRef.current) {
        return;
      }
      if (!result.ok) {
        setPanelError(mapLectureVideoApiError(result, copy));
        return;
      }
      onOutlineChange(result.data.sections);
      setPanelNotice(copy.notices.itemsReordered);
    } finally {
      if (isMountedRef.current) {
        setReordering(false);
      }
    }
  };

  return (
    <div
      aria-label={`${copy.heading}: ${lecture.title}`}
      className="mt-3 space-y-3 rounded-xl border border-line bg-subtle p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-extrabold text-ink">
          <Film className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.heading}</span>
        </h4>
        <span className="text-xs font-semibold text-muted">
          <bdi dir="ltr" className="tabular-nums font-mono">
            {lecture.items.length}
          </bdi>{' '}
          {copy.itemsCountLabel}
        </span>
      </div>

      {panelNotice ? (
        <p
          role="status"
          className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs font-bold text-ink"
        >
          {panelNotice}
        </p>
      ) : null}

      {panelError ? (
        <p
          role="alert"
          className="rounded-lg bg-tint px-3 py-2 text-xs font-bold text-accent"
        >
          {panelError}
        </p>
      ) : null}

      {lecture.items.length === 0 ? (
        <p className="rounded-lg border border-line bg-canvas px-3 py-2.5 text-xs font-medium text-muted">
          {copy.emptyItems}
        </p>
      ) : (
        <ol
          aria-label={`${copy.heading}: ${lecture.title}`}
          className="space-y-2.5"
        >
          {lecture.items.map((item, itemIndex) => {
            const uploadPct = uploadProgressByItem[item.id];
            if (item.type === 'QUIZ') {
              return (
                <LectureQuizItemRow
                  key={item.id}
                  item={item}
                  itemIndex={itemIndex}
                  totalItems={lecture.items.length}
                  isDraft={isDraft}
                  busy={busy}
                  reordering={reordering}
                  loadingAction={
                    quizActions.loadingQuizAction?.itemId === item.id
                      ? quizActions.loadingQuizAction.action
                      : null
                  }
                  activePreview={
                    quizActions.activeQuizPreview?.itemId === item.id
                      ? quizActions.activeQuizPreview.quiz
                      : null
                  }
                  editingDetail={
                    quizActions.editingQuiz?.itemId === item.id
                      ? quizActions.editingQuiz.quiz
                      : null
                  }
                  error={
                    quizActions.quizError?.itemId === item.id
                      ? quizActions.quizError.message
                      : null
                  }
                  orderCopy={copy}
                  copy={quizzesCopy}
                  onMove={(direction) =>
                    void handleReorderItem(itemIndex, direction)
                  }
                  onTogglePreview={(id) =>
                    void quizActions.togglePreviewQuiz(id)
                  }
                  onClosePreview={quizActions.closePreview}
                  onToggleEdit={(id) => void quizActions.toggleEditQuiz(id)}
                  onCancelEdit={quizActions.closeEdit}
                  onUploadImage={quizActions.uploadQuizImage}
                  onSaveEdit={quizActions.saveEditQuiz}
                />
              );
            }

            if (item.type === 'ATTACHMENT') {
              return (
                <LectureAttachmentItemRow
                  key={item.id}
                  item={item}
                  itemIndex={itemIndex}
                  totalItems={lecture.items.length}
                  isDraft={isDraft}
                  busy={busy}
                  reordering={reordering}
                  uploadProgress={uploadPct}
                  retrying={retryingPdfItemId === item.id}
                  opening={openingPdfItemId === item.id}
                  error={pdfError?.itemId === item.id ? pdfError.message : null}
                  activeAccess={
                    activePdfAccess?.itemId === item.id
                      ? activePdfAccess.access
                      : null
                  }
                  videoCopy={copy}
                  copy={attachmentsCopy}
                  onMove={(direction) =>
                    void handleReorderItem(itemIndex, direction)
                  }
                  onRetryFileSelected={(id, file) =>
                    void handleRetryPdfFileSelected(id, file)
                  }
                  onOpenAttachment={(id) => void handleOpenAttachment(id)}
                  onCloseAccessLink={() => setActivePdfAccess(null)}
                />
              );
            }

            return (
              <LectureVideoItemRow
                key={item.id}
                item={item}
                itemIndex={itemIndex}
                totalItems={lecture.items.length}
                isDraft={isDraft}
                busy={busy}
                reordering={reordering}
                uploadProgress={uploadPct}
                retrying={retryingItemId === item.id}
                syncing={syncingItemId === item.id}
                loadingPlayback={loadingPlaybackItemId === item.id}
                activePreview={
                  activePreview?.itemId === item.id
                    ? activePreview.playback
                    : null
                }
                copy={copy}
                onMove={(direction) =>
                  void handleReorderItem(itemIndex, direction)
                }
                onSyncStatus={(id) => void handleSyncStatus(id)}
                onRetryFileSelected={(id, file) =>
                  void handleRetryFileSelected(id, file)
                }
                onPreviewPlayback={(id) => void handlePreviewPlayback(id)}
                onClosePreview={() => setActivePreview(null)}
              />
            );
          })}
        </ol>
      )}

      {isDraft && (
        <>
          <LectureItemUploadForm
            lectureId={lecture.id}
            disabled={busy}
            copy={copy}
            validateFile={(file) => validateSelectedVideoFile(file, copy)}
            onResetFeedback={clearFeedback}
            onCreate={async ({ file, ...input }) => {
              const result = await createLectureVideoItem(
                courseId,
                sectionId,
                lecture.id,
                { ...input, fileName: file.name, fileSizeBytes: file.size },
                { baseUrl: apiBaseUrl },
              );
              if (!isMountedRef.current) return null;
              if (!result.ok) return mapLectureVideoApiError(result, copy);
              const { sections, item, upload } = result.data;
              onOutlineChange(sections);
              void executeDirectTusUpload({
                itemId: item.id,
                title: item.title,
                file,
                mimeType: input.mimeType,
                authorization: upload,
              });
              return null;
            }}
          />
          <LectureItemUploadForm
            lectureId={lecture.id}
            disabled={busy}
            copy={attachmentsCopy}
            validateFile={(file) =>
              validateSelectedPdfFile(file, attachmentsCopy)
            }
            onResetFeedback={clearFeedback}
            onCreate={async ({ file, ...input }) => {
              const checksumSha256 = await pdfChecksumSha256(file).catch(
                () => null,
              );
              if (!isMountedRef.current) return null;
              if (!checksumSha256) return attachmentsCopy.errors.fileReadFailed;
              const result = await createLectureAttachmentItem(
                courseId,
                sectionId,
                lecture.id,
                {
                  ...input,
                  fileName: file.name,
                  fileSizeBytes: file.size,
                  checksumSha256,
                },
                { baseUrl: apiBaseUrl },
              );
              if (!isMountedRef.current) return null;
              if (!result.ok)
                return mapLectureAttachmentApiError(result, attachmentsCopy);
              const { sections, item, upload, attemptId } = result.data;
              onOutlineChange(sections);
              void executeDirectPdfUpload({
                itemId: item.id,
                file,
                attemptId,
                authorization: upload,
              });
              return null;
            }}
          />
          <div className="space-y-3 rounded-xl border border-line bg-canvas p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-ink">
                <ClipboardCheck
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{quizzesCopy.addQuizHeading}</span>
              </span>
              <Button
                type="button"
                size="sm"
                variant={quizActions.isAddingQuiz ? 'outline' : 'default'}
                disabled={busy}
                onClick={() => {
                  clearFeedback();
                  quizActions.setIsAddingQuiz((prev) => !prev);
                }}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {quizActions.isAddingQuiz
                    ? quizzesCopy.closeAddQuizCta
                    : quizzesCopy.addQuizCta}
                </span>
              </Button>
            </div>

            {quizActions.isAddingQuiz ? (
              <LectureQuizEditorForm
                key={`create-quiz-${lecture.id}`}
                mode="create"
                idPrefix={`create-quiz-${lecture.id}`}
                disabled={busy}
                copy={quizzesCopy}
                onUploadImage={quizActions.uploadQuizImage}
                onSubmitPayload={quizActions.createQuiz}
                onCancel={() => quizActions.setIsAddingQuiz(false)}
              />
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
