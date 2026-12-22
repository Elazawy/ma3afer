import {
  refundEligibilityResponseSchema,
  refundPolicySettingsSchema,
  type RefundEligibilityResponse,
  type RefundPolicySettings,
  type UpdateRefundPolicyInput,
} from '@ma3afer/shared';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
  type StructuredApiResult,
} from './json-request';

export function fetchAdminRefundPolicy(
  baseUrl?: string,
): Promise<StructuredApiResult<RefundPolicySettings>> {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () => client.GET('/admin/refunds/policy', buildJsonRequestInit()),
    refundPolicySettingsSchema,
  );
}

export function updateAdminRefundPolicy(
  body: UpdateRefundPolicyInput,
  baseUrl?: string,
): Promise<StructuredApiResult<RefundPolicySettings>> {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.PUT('/admin/refunds/policy', {
        ...buildJsonRequestInit(),
        body,
      }),
    refundPolicySettingsSchema,
  );
}

export function checkAdminRefundEligibility(
  receipt: string,
  baseUrl?: string,
): Promise<StructuredApiResult<RefundEligibilityResponse>> {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.GET('/admin/refunds/eligibility', {
        params: { query: { receipt } },
        ...buildJsonRequestInit(),
      }),
    refundEligibilityResponseSchema,
  );
}

export function confirmAdminRefund(
  purchaseId: string,
  baseUrl?: string,
): Promise<StructuredApiResult<RefundEligibilityResponse>> {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST('/admin/refunds', {
        ...buildJsonRequestInit(),
        body: { purchaseId },
      }),
    refundEligibilityResponseSchema,
  );
}
