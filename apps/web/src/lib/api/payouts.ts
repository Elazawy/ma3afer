import {
  payoutMinimumSchema,
  payoutRequestSchema,
  pendingPayoutSchema,
  approvedPayoutSchema,
  payoutPaymentReceiptSchema,
  payoutDecisionReceiptSchema,
  type PayoutDecision,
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

export function fetchPendingPayouts(baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () => client.GET('/admin/payouts/requests', buildJsonRequestInit()),
    pendingPayoutSchema.array(),
  );
}

export function fetchApprovedPayouts(baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.GET('/admin/payouts/requests/approved', buildJsonRequestInit()),
    approvedPayoutSchema.array(),
  );
}

export function recordPayout(id: string, reference: string, baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.PUT('/admin/payouts/requests/{id}/payment', {
        params: { path: { id } },
        body: { reference },
        ...buildJsonRequestInit(),
      }),
    payoutPaymentReceiptSchema,
  );
}

export function decidePayout(
  id: string,
  status: PayoutDecision,
  baseUrl?: string,
) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.PUT('/admin/payouts/requests/{id}/decision', {
        params: { path: { id } },
        body: { status },
        ...buildJsonRequestInit(),
      }),
    payoutDecisionReceiptSchema,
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
