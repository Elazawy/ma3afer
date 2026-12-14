import {
  courseIdSchema,
  lectureIdSchema,
  sectionIdSchema,
} from '@ma3afer/shared';
import { parseWithZod } from '../common/zod-validation';

export interface ParsedLecturePathParams {
  courseId: string;
  sectionId: string;
  lectureId: string;
}

/**
 * Validates `:courseId`, `:sectionId`, and `:lectureId` route parameters for Lecture Item controllers.
 */
export function parseLecturePathParams(
  rawCourseId: string,
  rawSectionId: string,
  rawLectureId: string,
): ParsedLecturePathParams {
  return {
    courseId: parseWithZod(courseIdSchema, rawCourseId),
    sectionId: parseWithZod(sectionIdSchema, rawSectionId),
    lectureId: parseWithZod(lectureIdSchema, rawLectureId),
  };
}
