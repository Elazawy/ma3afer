import {
  rechargeCodeBatchListSchema,
  rechargeCodeBatchSchema,
  type IssueRechargeCodeBatch,
} from '@ma3afer/shared';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
  resolveBrowserApiBaseUrl,
} from './json-request';

const path = '/admin/recharge-code-batches';

export function fetchRechargeCodeBatches(baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () => client.GET(path, buildJsonRequestInit()),
    rechargeCodeBatchListSchema,
  );
}

export function fetchRechargeCodeBatch(id: string, baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.GET('/admin/recharge-code-batches/{id}', {
        params: { path: { id } },
        ...buildJsonRequestInit(),
      }),
    rechargeCodeBatchSchema,
  );
}

export function revokeRechargeCodeBatch(id: string, baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/recharge-code-batches/{id}/revoke', {
        params: { path: { id } },
        ...buildJsonRequestInit(),
      }),
    rechargeCodeBatchSchema,
  );
}

export function issueRechargeCodeBatch(
  body: IssueRechargeCodeBatch,
  baseUrl?: string,
) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () => client.POST(path, { body, ...buildJsonRequestInit() }),
    rechargeCodeBatchSchema,
  );
}

export function rechargeDownloadUrl(
  id: string,
  format: 'csv' | 'pdf',
  baseUrl?: string,
) {
  return `${resolveBrowserApiBaseUrl(baseUrl)}${path}/${id}/${format}`;
}
