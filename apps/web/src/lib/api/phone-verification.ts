import { phoneVerificationSchema } from '@ma3afer/shared';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
} from './json-request';

export function requestPhoneVerification(baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST(
        '/student/phone-verification/request',
        buildJsonRequestInit(),
      ),
    phoneVerificationSchema,
  );
}

export function confirmPhoneVerification(code: string, baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST('/student/phone-verification/confirm', {
        body: { code },
        ...buildJsonRequestInit(),
      }),
    phoneVerificationSchema,
  );
}
