import { buildBrowserApiClient, buildJsonRequestInit } from './json-request';

export async function fetchStudentNotifications(
  expectedUserId: string,
  baseUrl?: string,
) {
  const client = buildBrowserApiClient({ baseUrl });
  const { data, response } = await client.GET('/student/notifications', {
    ...buildJsonRequestInit(),
    params: { query: { expectedUserId } },
  });
  if (response.status === 409) return null;
  if (!Array.isArray(data)) throw new Error('Could not load notifications');
  return data;
}
