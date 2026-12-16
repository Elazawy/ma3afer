import {
  academicCatalogResponseSchema,
  gradeTrackSubjectsResponseSchema,
  publicCourseResultsSchema,
  type PublicCourseQuery,
} from '@ma3afer/shared';
import { createApiClient } from './client';

export async function getPublicCatalog(query: PublicCourseQuery) {
  const { gradeId, trackId, subjectId } = query;
  const client = createApiClient({ credentials: 'omit' });
  const options = {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  } as const;
  if (query.q || (gradeId && trackId && subjectId)) {
    const { data } = await client.GET('/courses', {
      ...options,
      params: { query },
    });
    return publicCourseResultsSchema.parse(data);
  }
  if (gradeId && trackId) {
    const { data, response } = await client.GET(
      '/catalog/grades/{gradeId}/tracks/{trackId}/subjects',
      {
        ...options,
        params: { path: { gradeId, trackId } },
      },
    );
    if (response.status === 404) return null;
    return gradeTrackSubjectsResponseSchema.parse(data);
  }
  const { data } = await client.GET('/catalog/grades', options);
  return academicCatalogResponseSchema.parse(data);
}
