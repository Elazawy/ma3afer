'use client';

import { useState, type RefObject } from 'react';
import type {
  CourseSection,
  LectureQuizDetail,
  QuizImageAllowedMimeType,
  QuizImageAsset,
  SaveLectureQuizItemInput,
} from '@ma3afer/shared';
import {
  completeLectureQuizImageUpload,
  createLectureQuizImageUpload,
  createLectureQuizItem,
  failLectureQuizImageUpload,
  getTeacherLectureQuiz,
  updateLectureQuizItem,
} from '@/lib/api/teacher-courses';
import { uploadFileToBunnyStorage } from '@/lib/media/bunny-storage-upload';
import { computeFileChecksumSha256 } from '@/lib/media/file-checksum';
import {
  mapLectureQuizApiError,
  type QuizOutlineCopy,
} from './lecture-quiz-helpers';
import { generateClientUploadId } from './lecture-video-helpers';

export type QuizLoadingAction = 'preview' | 'edit';

interface UseLectureQuizActionsParams {
  courseId: string;
  sectionId: string;
  lectureId: string;
  apiBaseUrl?: string;
  quizzesCopy: QuizOutlineCopy;
  isMountedRef: RefObject<boolean>;
  onOutlineChange: (
    updater:
      CourseSection[] | ((prevSections: CourseSection[]) => CourseSection[]),
  ) => void;
  onNotice: (message: string) => void;
  onClearFeedback: () => void;
}

export function useLectureQuizActions({
  courseId,
  sectionId,
  lectureId,
  apiBaseUrl,
  quizzesCopy,
  isMountedRef,
  onOutlineChange,
  onNotice,
  onClearFeedback,
}: UseLectureQuizActionsParams) {
  const [isAddingQuiz, setIsAddingQuiz] = useState(false);
  const [loadingQuizAction, setLoadingQuizAction] = useState<{
    itemId: string;
    action: QuizLoadingAction;
  } | null>(null);
  const [quizError, setQuizError] = useState<{
    itemId: string;
    message: string;
  } | null>(null);
  const [activeQuizPreview, setActiveQuizPreview] = useState<{
    itemId: string;
    quiz: LectureQuizDetail;
  } | null>(null);
  const [editingQuiz, setEditingQuiz] = useState<{
    itemId: string;
    quiz: LectureQuizDetail;
  } | null>(null);

  const fetchQuizDetailForAction = async (
    itemId: string,
    action: QuizLoadingAction,
  ) => {
    if (loadingQuizAction) {
      return;
    }
    onClearFeedback();
    setQuizError(null);
    setLoadingQuizAction({ itemId, action });
    try {
      const result = await getTeacherLectureQuiz(
        courseId,
        sectionId,
        lectureId,
        itemId,
        { baseUrl: apiBaseUrl },
      );
      if (!isMountedRef.current) {
        return;
      }
      if (!result.ok) {
        setQuizError({
          itemId,
          message: mapLectureQuizApiError(result, quizzesCopy),
        });
        return;
      }
      if (action === 'preview') {
        if (editingQuiz?.itemId === itemId) {
          setEditingQuiz(null);
        }
        setActiveQuizPreview({ itemId, quiz: result.data.quiz });
      } else {
        if (activeQuizPreview?.itemId === itemId) {
          setActiveQuizPreview(null);
        }
        setEditingQuiz({ itemId, quiz: result.data.quiz });
      }
    } finally {
      if (isMountedRef.current) {
        setLoadingQuizAction(null);
      }
    }
  };

  const togglePreviewQuiz = async (itemId: string) => {
    if (activeQuizPreview?.itemId === itemId) {
      setActiveQuizPreview(null);
      return;
    }
    await fetchQuizDetailForAction(itemId, 'preview');
  };

  const toggleEditQuiz = async (itemId: string) => {
    if (editingQuiz?.itemId === itemId) {
      setEditingQuiz(null);
      return;
    }
    await fetchQuizDetailForAction(itemId, 'edit');
  };

  const createQuiz = async (
    payload: SaveLectureQuizItemInput,
  ): Promise<string | null> => {
    onClearFeedback();
    const result = await createLectureQuizItem(
      courseId,
      sectionId,
      lectureId,
      payload,
      { baseUrl: apiBaseUrl },
    );
    if (!isMountedRef.current) {
      return null;
    }
    if (!result.ok) {
      return mapLectureQuizApiError(result, quizzesCopy);
    }
    onOutlineChange(result.data.sections);
    setIsAddingQuiz(false);
    onNotice(quizzesCopy.notices.createdSuccess);
    return null;
  };

  const saveEditQuiz = async (
    itemId: string,
    payload: SaveLectureQuizItemInput,
  ): Promise<string | null> => {
    onClearFeedback();
    setQuizError(null);
    const result = await updateLectureQuizItem(
      courseId,
      sectionId,
      lectureId,
      itemId,
      payload,
      { baseUrl: apiBaseUrl },
    );
    if (!isMountedRef.current) {
      return null;
    }
    if (!result.ok) {
      return mapLectureQuizApiError(result, quizzesCopy);
    }
    onOutlineChange(result.data.sections);
    setEditingQuiz(null);
    onNotice(quizzesCopy.notices.updatedSuccess);
    return null;
  };

  const uploadQuizImage = async (
    file: File,
    mimeType: QuizImageAllowedMimeType,
    signal?: AbortSignal,
  ): Promise<
    { ok: true; image: QuizImageAsset } | { ok: false; error: string }
  > => {
    const checksumSha256 = await computeFileChecksumSha256(file).catch(
      () => null,
    );
    if (!isMountedRef.current || signal?.aborted) {
      return { ok: false, error: quizzesCopy.errors.imageUploadAborted };
    }
    if (!checksumSha256) {
      return { ok: false, error: quizzesCopy.errors.imageFileReadFailed };
    }

    const initResult = await createLectureQuizImageUpload(
      courseId,
      sectionId,
      lectureId,
      {
        fileName: file.name,
        mimeType,
        fileSizeBytes: file.size,
        checksumSha256,
        clientUploadId: generateClientUploadId(),
      },
      { baseUrl: apiBaseUrl },
    );
    if (!isMountedRef.current || signal?.aborted) {
      return { ok: false, error: quizzesCopy.errors.imageUploadAborted };
    }
    if (!initResult.ok) {
      return {
        ok: false,
        error: mapLectureQuizApiError(initResult, quizzesCopy),
      };
    }

    const directResult = await uploadFileToBunnyStorage({
      file,
      authorization: initResult.data.upload,
      signal,
    });
    if (!isMountedRef.current) {
      return { ok: false, error: quizzesCopy.errors.imageUploadAborted };
    }

    if (directResult.ok) {
      const completeResult = await completeLectureQuizImageUpload(
        courseId,
        sectionId,
        lectureId,
        initResult.data.image.id,
        { attemptId: initResult.data.attemptId },
        { baseUrl: apiBaseUrl },
      );
      if (!isMountedRef.current) {
        return { ok: false, error: quizzesCopy.errors.imageUploadAborted };
      }
      if (!completeResult.ok) {
        return {
          ok: false,
          error: mapLectureQuizApiError(completeResult, quizzesCopy),
        };
      }
      return { ok: true, image: completeResult.data.image };
    }

    if (directResult.reason === 'aborted') {
      return { ok: false, error: quizzesCopy.errors.imageUploadAborted };
    }

    await failLectureQuizImageUpload(
      courseId,
      sectionId,
      lectureId,
      initResult.data.image.id,
      { attemptId: initResult.data.attemptId },
      { baseUrl: apiBaseUrl },
    );
    return { ok: false, error: quizzesCopy.errors.imageDirectUploadFailed };
  };

  return {
    isAddingQuiz,
    setIsAddingQuiz,
    loadingQuizAction,
    quizError,
    activeQuizPreview,
    editingQuiz,
    closePreview: () => setActiveQuizPreview(null),
    closeEdit: () => setEditingQuiz(null),
    togglePreviewQuiz,
    toggleEditQuiz,
    createQuiz,
    saveEditQuiz,
    uploadQuizImage,
  };
}
