import type { BunnyDirectUploadAuthorization } from '@ma3afer/shared';

export const DEFAULT_TUS_CHUNK_SIZE_BYTES = 5 * 1024 * 1024;

export interface UploadVideoToBunnyTusParams {
  file: Blob;
  title: string;
  authorization: BunnyDirectUploadAuthorization;
  fileName?: string;
  filetype?: string;
  chunkSizeBytes?: number;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

export type BunnyTusUploadResult =
  | { ok: true }
  | {
      ok: false;
      status: number;
      reason: 'network_error' | 'aborted' | 'http_error' | 'invalid_response';
    };

function encodeUtf8Base64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index] ?? 0);
  }
  return btoa(binary);
}

function buildBunnyTusHeaders(
  authorization: BunnyDirectUploadAuthorization,
): Record<string, string> {
  return {
    'Tus-Resumable': '1.0.0',
    AuthorizationSignature: authorization.authorizationSignature,
    AuthorizationExpire: String(authorization.authorizationExpire),
    VideoId: authorization.videoId,
    LibraryId: authorization.libraryId,
  };
}

function buildUploadMetadata(params: {
  title: string;
  filetype: string;
  fileName?: string;
}): string {
  const entries = [
    `title ${encodeUtf8Base64(params.title)}`,
    `filetype ${encodeUtf8Base64(params.filetype)}`,
  ];
  if (params.fileName && params.fileName.trim().length > 0) {
    entries.push(`filename ${encodeUtf8Base64(params.fileName.trim())}`);
  }
  return entries.join(',');
}

function isAbortError(error: unknown, signal?: AbortSignal): boolean {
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

function parseUploadOffset(headerValue: string | null): number | null {
  if (!headerValue || !/^\d+$/.test(headerValue.trim())) {
    return null;
  }
  return Number.parseInt(headerValue.trim(), 10);
}

/**
 * Streams a browser `File`/`Blob` directly to Bunny Stream's TUS 1.0.0 endpoint
 * using scoped server-issued upload credentials without passing media bytes
 * through the Ma3afer API.
 */
export async function uploadVideoToBunnyTus(
  params: UploadVideoToBunnyTusParams,
): Promise<BunnyTusUploadResult> {
  const fetchFn = params.fetchImpl ?? fetch;
  const totalBytes = params.file.size;
  if (!Number.isFinite(totalBytes) || totalBytes <= 0) {
    return { ok: false, status: 0, reason: 'invalid_response' };
  }

  if (params.signal?.aborted) {
    return { ok: false, status: 0, reason: 'aborted' };
  }

  const chunkSizeBytes = Math.max(
    1,
    params.chunkSizeBytes ?? DEFAULT_TUS_CHUNK_SIZE_BYTES,
  );
  const fileName =
    params.fileName ?? ('name' in params.file ? String(params.file.name) : '');
  const filetype =
    params.filetype || params.file.type || 'application/octet-stream';
  const baseHeaders = buildBunnyTusHeaders(params.authorization);

  let createResponse: Response;
  try {
    createResponse = await fetchFn(params.authorization.endpoint, {
      method: 'POST',
      headers: {
        ...baseHeaders,
        'Upload-Length': String(totalBytes),
        'Upload-Metadata': buildUploadMetadata({
          title: params.title,
          filetype,
          fileName,
        }),
      },
      signal: params.signal,
    });
  } catch (error) {
    return {
      ok: false,
      status: 0,
      reason: isAbortError(error, params.signal) ? 'aborted' : 'network_error',
    };
  }

  if (!createResponse.ok) {
    return { ok: false, status: createResponse.status, reason: 'http_error' };
  }

  const rawLocation = createResponse.headers.get('location');
  if (!rawLocation) {
    return {
      ok: false,
      status: createResponse.status,
      reason: 'invalid_response',
    };
  }

  let uploadUrl: string;
  try {
    uploadUrl = new URL(rawLocation, params.authorization.endpoint).toString();
  } catch {
    return {
      ok: false,
      status: createResponse.status,
      reason: 'invalid_response',
    };
  }

  let offset =
    parseUploadOffset(createResponse.headers.get('upload-offset')) ?? 0;
  params.onProgress?.(Math.min(100, Math.round((offset / totalBytes) * 100)));

  while (offset < totalBytes) {
    if (params.signal?.aborted) {
      return { ok: false, status: 0, reason: 'aborted' };
    }

    const end = Math.min(offset + chunkSizeBytes, totalBytes);
    const chunk = params.file.slice(offset, end);

    let patchResponse: Response;
    try {
      patchResponse = await fetchFn(uploadUrl, {
        method: 'PATCH',
        headers: {
          ...baseHeaders,
          'Upload-Offset': String(offset),
          'Content-Type': 'application/offset+octet-stream',
        },
        body: chunk,
        signal: params.signal,
      });
    } catch (error) {
      return {
        ok: false,
        status: 0,
        reason: isAbortError(error, params.signal)
          ? 'aborted'
          : 'network_error',
      };
    }

    if (!patchResponse.ok) {
      return {
        ok: false,
        status: patchResponse.status,
        reason: 'http_error',
      };
    }

    const headerOffset = parseUploadOffset(
      patchResponse.headers.get('upload-offset'),
    );
    const nextOffset = headerOffset ?? end;
    if (nextOffset <= offset || nextOffset > totalBytes) {
      return {
        ok: false,
        status: patchResponse.status,
        reason: 'invalid_response',
      };
    }

    offset = nextOffset;
    params.onProgress?.(Math.min(100, Math.round((offset / totalBytes) * 100)));
  }

  return { ok: true };
}
