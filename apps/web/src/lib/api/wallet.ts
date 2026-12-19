import {
  studentWalletSchema,
  topUpSchema,
  type LecturePurchase,
  type PackagePurchase,
  type StartTopUp,
  type StudentWallet,
} from '@ma3afer/shared';
import { createApiClient, getBrowserApiBaseUrl } from './client';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
  executeStructuredJsonRequest,
} from './json-request';

export function currentAccess(
  { access }: StudentWallet,
  { lectureId, packageId }: { lectureId?: string; packageId?: string },
) {
  if (packageId && access?.packageIds.includes(packageId)) {
    return { expiresAt: access.packageExpiresAt?.[packageId] };
  }
  if (lectureId && access?.lectureIds.includes(lectureId)) {
    return { expiresAt: access.lectureExpiresAt?.[lectureId] };
  }
}

export function nextAccessExpiry({ access }: StudentWallet) {
  return [
    ...Object.values(access?.lectureExpiresAt ?? {}),
    ...Object.values(access?.packageExpiresAt ?? {}),
  ].sort()[0];
}

export async function fetchStudentWallet(
  baseUrl = getBrowserApiBaseUrl(),
): Promise<StudentWallet> {
  const client = createApiClient({ baseUrl, credentials: 'include' });
  const { data } = await client.GET('/student/wallet', {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
  return studentWalletSchema.parse(data);
}

export function purchaseLecture(input: LecturePurchase) {
  const client = buildBrowserApiClient();
  return executeStructuredJsonRequest(
    () =>
      client.POST('/student/lecture-purchases', {
        body: input,
        ...buildJsonRequestInit(),
      }),
    studentWalletSchema,
  );
}

export function purchasePackage(input: PackagePurchase) {
  const client = buildBrowserApiClient();
  return executeStructuredJsonRequest(
    () =>
      client.POST('/student/package-purchases', {
        body: input,
        ...buildJsonRequestInit(),
      }),
    studentWalletSchema,
  );
}

export function redeemRechargeCode(code: string, baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST('/student/recharge-codes/redeem', {
        body: { code },
        ...buildJsonRequestInit(),
      }),
    studentWalletSchema,
  );
}

export function startTopUp(input: StartTopUp, baseUrl?: string) {
  const client = buildBrowserApiClient({ baseUrl });
  return executeStructuredJsonRequest(
    () =>
      client.POST('/student/top-ups', {
        body: input,
        ...buildJsonRequestInit(),
      }),
    topUpSchema,
  );
}
