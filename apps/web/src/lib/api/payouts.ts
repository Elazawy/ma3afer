import {
  payoutMinimumSchema,
  payoutRequestSchema,
  type SubmitPayout,
} from '@ma3afer/shared';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
} from './json-request';

export function submitPayout(body: SubmitPayout, baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST('/teacher/payout-requests', {
        body,
        ...buildJsonRequestInit(),
      }),
    payoutRequestSchema,
  );
}

const path = '/admin/payouts/minimum';
export function fetchPayoutMinimum(baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () => client.GET(path, buildJsonRequestInit()),
    payoutMinimumSchema,
  );
}

export function savePayoutMinimum(
  minimumPayoutPiasters: number,
  baseUrl?: string,
) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.PUT(path, {
        body: { minimumPayoutPiasters },
        ...buildJsonRequestInit(),
      }),
    payoutMinimumSchema,
  );
}
