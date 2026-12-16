import { teacherProfileSchema, type TeacherProfile } from '@ma3afer/shared';
import type { AuthRequestOptions } from './auth';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
} from './json-request';

export function saveTeacherProfile(
  profile: TeacherProfile,
  options: AuthRequestOptions = {},
) {
  const client = buildBrowserApiClient(options);
  return executeStructuredJsonRequest(
    () =>
      client.PUT('/teacher/profile', {
        body: profile,
        ...buildJsonRequestInit(options),
      }),
    teacherProfileSchema,
  );
}
