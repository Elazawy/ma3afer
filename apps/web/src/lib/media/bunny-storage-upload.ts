import type { BunnyStorageDirectUploadAuthorization } from '@ma3afer/shared';

import {
  isUploadAbortError,
  type DirectMediaUploadResult,
} from './media-upload-types';

export interface UploadFileToBunnyStorageParams {
  file: Blob;
  authorization: BunnyStorageDirectUploadAuthorization;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

export type UploadPdfToBunnyStorageParams = UploadFileToBunnyStorageParams;
export type BunnyStorageUploadResult = DirectMediaUploadResult;

/**
 * Uploads a browser `File`/`Blob` (PDF or Quiz image) directly to Bunny Storage
 * via the server-issued AWS SigV4 presigned `PUT` URL without passing file
 * bytes or Ma3afer auth cookies through the API.
 */
export async function uploadFileToBunnyStorage(
  params: UploadFileToBunnyStorageParams,
): Promise<BunnyStorageUploadResult> {
  const fetchFn = params.fetchImpl ?? fetch;
  const totalBytes = params.file.size;
  if (
    !Number.isFinite(totalBytes) ||
    totalBytes <= 0 ||
    totalBytes > params.authorization.maxSizeBytes
  ) {
    return { ok: false, status: 0, reason: 'invalid_response' };
  }

  if (params.signal?.aborted) {
    return { ok: false, status: 0, reason: 'aborted' };
  }

  params.onProgress?.(0);

  let response: Response;
  try {
    response = await fetchFn(params.authorization.uploadUrl, {
      method: params.authorization.method,
      headers: params.authorization.headers,
      body: params.file,
      credentials: 'omit',
      signal: params.signal,
    });
  } catch (error) {
    return {
      ok: false,
      status: 0,
      reason: isUploadAbortError(error, params.signal)
        ? 'aborted'
        : 'network_error',
    };
  }

  if (!response.ok) {
    return { ok: false, status: response.status, reason: 'http_error' };
  }

  params.onProgress?.(100);
  return { ok: true };
}

export function uploadPdfToBunnyStorage(
  params: UploadPdfToBunnyStorageParams,
): Promise<BunnyStorageUploadResult> {
  return uploadFileToBunnyStorage(params);
}
