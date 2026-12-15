'use client';

import { useState, type RefObject } from 'react';
import type {
  CourseSection,
  LectureQuizDetail,
  SaveLectureQuizItemInput,
} from '@ma3afer/shared';
import {
  createLectureQuizItem,
  getTeacherLectureQuiz,
  updateLectureQuizItem,
} from '@/lib/api/teacher-courses';
import {
  mapLectureQuizApiError,
  type QuizOutlineCopy,
} from './lecture-quiz-helpers';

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
  };
}
