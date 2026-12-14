export type DirectMediaUploadFailureReason =
  'network_error' | 'aborted' | 'http_error' | 'invalid_response';

export type DirectMediaUploadResult =
  | { ok: true }
  | {
      ok: false;
      status: number;
      reason: DirectMediaUploadFailureReason;
    };

/**
 * Returns whether an upload error or signal indicates the user aborted the request.
 */
export function isUploadAbortError(
  error: unknown,
  signal?: AbortSignal,
): boolean {
  if (signal?.aborted) {
    return true;
  }
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}
