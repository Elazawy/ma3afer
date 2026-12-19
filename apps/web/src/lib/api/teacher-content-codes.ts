import {
  contentCodeBatchSchema,
  contentCodeWorkspaceSchema,
  type IssueContentCodeBatch,
} from '@ma3afer/shared';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
} from './json-request';

const path = '/teacher/content-code-batches';

export function fetchContentCodes(baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () => client.GET(path, buildJsonRequestInit()),
    contentCodeWorkspaceSchema,
  );
}

export function issueContentCodes(
  body: IssueContentCodeBatch,
  baseUrl?: string,
) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () => client.POST(path, { body, ...buildJsonRequestInit() }),
    contentCodeBatchSchema,
  );
}

export function fetchContentCodeBatch(id: string, baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.GET('/teacher/content-code-batches/{id}', {
        params: { path: { id } },
        ...buildJsonRequestInit(),
      }),
    contentCodeBatchSchema,
  );
}

export function revokeContentCode(id: string, code: string, baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST('/teacher/content-code-batches/{id}/revoke', {
        params: { path: { id } },
        body: { code },
        ...buildJsonRequestInit(),
      }),
    contentCodeBatchSchema,
  );
}
