import { freePreviewPlaybackResponseSchema } from '@ma3afer/shared';
import type { operations } from './generated/schema';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
} from './json-request';

export type FreePreviewPath =
  operations['authorizeFreePreviewPlayback']['parameters']['path'];

export function authorizeFreePreviewPlayback(path: FreePreviewPath) {
  const client = buildBrowserApiClient({ credentials: 'omit' });
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/courses/{courseId}/lectures/{lectureId}/items/{itemId}/video/playback',
        {
          params: { path },
          ...buildJsonRequestInit(),
        },
      ),
    freePreviewPlaybackResponseSchema,
  );
}
