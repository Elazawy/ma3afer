import { cache } from 'react';
import { publicTeacherProfileSchema, teacherIdSchema } from '@ma3afer/shared';
import { createApiClient } from './client';

export const getPublicTeacher = cache(async (teacherId: string) => {
  if (!teacherIdSchema.safeParse(teacherId).success) {
    return { state: 'not_found' } as const;
  }
  try {
    const client = createApiClient({ credentials: 'omit' });
    const { data, response } = await client.GET('/teachers/{teacherId}', {
      params: { path: { teacherId } },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 404) return { state: 'not_found' } as const;
    if (!response.ok) return { state: 'error' } as const;
    return {
      state: 'ok',
      data: publicTeacherProfileSchema.parse(data),
    } as const;
  } catch {
    return { state: 'error' } as const;
  }
});
