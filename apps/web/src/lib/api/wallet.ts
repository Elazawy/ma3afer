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

export function hasCurrentAccess(
  wallet: StudentWallet,
  target: { lectureId?: string; packageId?: string },
): boolean {
  const { access } = wallet;
  if (!access) return false;
  return target.packageId
    ? access.packageIds.includes(target.packageId)
    : !!target.lectureId && access.lectureIds.includes(target.lectureId);
}

export function currentAccessExpiry(
  wallet: StudentWallet,
  target: { lectureId?: string; packageId?: string },
): string | undefined {
  if (target.packageId)
    return wallet.access?.packageExpiresAt?.[target.packageId];
  if (target.lectureId)
    return wallet.access?.lectureExpiresAt?.[target.lectureId];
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
