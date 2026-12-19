import { contentCodeRedemptionSchema } from '@ma3afer/shared';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
} from './json-request';

export function redeemContentCode(
  code: string,
  expectedUserId: string,
  baseUrl?: string,
) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST('/student/content-codes/redeem', {
        body: { code, expectedUserId },
        ...buildJsonRequestInit(),
      }),
    contentCodeRedemptionSchema,
  );
}
