import { cache } from 'react';
import {
  courseIdSchema,
  lectureIdSchema,
  publicCourseDetailResponseSchema,
  publicCourseLectureDetailResponseSchema,
  type PublicCourseDetailResponse,
  type PublicCourseLectureDetailResponse,
} from '@ma3afer/shared';
import { createApiClient, type ApiClientOptions } from './client';
import type { components } from './generated/schema';

export type OpenApiPublicCourseTeacherDto =
  components['schemas']['PublicCourseTeacherDto'];
export type OpenApiPublicCourseLectureVideoSummaryDto =
  components['schemas']['PublicCourseLectureVideoSummaryDto'];
export type OpenApiPublicCourseLectureAttachmentSummaryDto =
  components['schemas']['PublicCourseLectureAttachmentSummaryDto'];
export type OpenApiPublicCourseLectureQuizSummaryDto =
  components['schemas']['PublicCourseLectureQuizSummaryDto'];
export type OpenApiPublicCourseLectureItemDto =
  components['schemas']['PublicCourseLectureItemDto'];
export type OpenApiPublicCourseLectureDto =
  components['schemas']['PublicCourseLectureDto'];
export type OpenApiPublicCourseSectionDto =
  components['schemas']['PublicCourseSectionDto'];
export type OpenApiPublicCourseDto = components['schemas']['PublicCourseDto'];
export type OpenApiPublicCourseDetailResponseDto =
  components['schemas']['PublicCourseDetailResponseDto'];
export type OpenApiPublicCourseSectionSummaryDto =
  components['schemas']['PublicCourseSectionSummaryDto'];
export type OpenApiPublicCourseLectureDetailResponseDto =
  components['schemas']['PublicCourseLectureDetailResponseDto'];

export type PublicCourseFetchResult =
  | { state: 'ok'; data: PublicCourseDetailResponse }
  | { state: 'not_found' }
  | { state: 'error' };

export type PublicCourseLectureFetchResult =
  | { state: 'ok'; data: PublicCourseLectureDetailResponse }
  | { state: 'not_found' }
  | { state: 'error' };

export interface FetchPublicCourseOptions extends ApiClientOptions {
  timeoutMs?: number;
}

const DEFAULT_PUBLIC_COURSE_TIMEOUT_MS = 5000;

/**
 * Fetches a `PUBLISHED` Course and its ordered public outline (`GET /courses/{courseId}`).
 */
export async function fetchPublicCourse(
  courseId: string,
  options: FetchPublicCourseOptions = {},
): Promise<PublicCourseFetchResult> {
  if (!courseIdSchema.safeParse(courseId).success) {
    return { state: 'not_found' };
  }

  const client = createApiClient({
    baseUrl: options.baseUrl,
    fetch: options.fetch,
  });

  try {
    const { data, response } = await client.GET('/courses/{courseId}', {
      params: { path: { courseId } },
      cache: 'no-store',
      signal: AbortSignal.timeout(
        options.timeoutMs ?? DEFAULT_PUBLIC_COURSE_TIMEOUT_MS,
      ),
    });

    if (response.status === 200) {
      const parsed = publicCourseDetailResponseSchema.safeParse(data);
      return parsed.success
        ? { state: 'ok', data: parsed.data }
        : { state: 'error' };
    }

    if (response.status === 404 || response.status === 400) {
      return { state: 'not_found' };
    }

    return { state: 'error' };
  } catch {
    return { state: 'error' };
  }
}

/**
 * Deduplicates `fetchPublicCourse` within a single React Server render (`generateMetadata` + page).
 */
export const getCachedPublicCourse = cache((courseId: string) =>
  fetchPublicCourse(courseId),
);

/**
 * Fetches a single published Lecture inside a `PUBLISHED` Course (`GET /courses/{courseId}/lectures/{lectureId}`).
 */
export async function fetchPublicCourseLecture(
  courseId: string,
  lectureId: string,
  options: FetchPublicCourseOptions = {},
): Promise<PublicCourseLectureFetchResult> {
  if (
    !courseIdSchema.safeParse(courseId).success ||
    !lectureIdSchema.safeParse(lectureId).success
  ) {
    return { state: 'not_found' };
  }

  const client = createApiClient({
    baseUrl: options.baseUrl,
    fetch: options.fetch,
  });

  try {
    const { data, response } = await client.GET(
      '/courses/{courseId}/lectures/{lectureId}',
      {
        params: { path: { courseId, lectureId } },
        cache: 'no-store',
        signal: AbortSignal.timeout(
          options.timeoutMs ?? DEFAULT_PUBLIC_COURSE_TIMEOUT_MS,
        ),
      },
    );

    if (response.status === 200) {
      const parsed = publicCourseLectureDetailResponseSchema.safeParse(data);
      return parsed.success
        ? { state: 'ok', data: parsed.data }
        : { state: 'error' };
    }

    if (response.status === 404 || response.status === 400) {
      return { state: 'not_found' };
    }

    return { state: 'error' };
  } catch {
    return { state: 'error' };
  }
}
