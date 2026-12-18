import { studentWalletSchema, type StudentWallet } from '@ma3afer/shared';
import { createApiClient, getBrowserApiBaseUrl } from './client';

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
