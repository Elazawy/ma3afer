import type { BunnyStorageDirectUploadAuthorization } from '@ma3afer/shared';
import { describe, expect, it, vi } from 'vitest';
import {
  uploadFileToBunnyStorage,
  uploadPdfToBunnyStorage,
} from './bunny-storage-upload';

const SAMPLE_AUTH: BunnyStorageDirectUploadAuthorization = {
  provider: 'BUNNY_STORAGE',
  method: 'PUT',
  uploadUrl:
    'https://de-s3.storage.bunnycdn.com/ma3afer-zone/courses/1/lectures/2/attachments/doc.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=deadbeef',
  headers: {
    'Content-Type': 'application/pdf',
    'x-amz-checksum-sha256': 'MV1Cm3cUzttq0ErDEkAUUldpJjBFfzyIJTxb7OrHYCc=',
  },
  maxSizeBytes: 52_428_800,
  expiresAt: '2026-12-14T10:15:00.000Z',
};

describe('uploadPdfToBunnyStorage', () => {
  it('uploads PDF bytes directly via PUT with authorization headers and no credentials, reporting progress 0 -> 100', async () => {
    const file = new File(
      [new Uint8Array([0x25, 0x50, 0x44, 0x46])],
      'notes.pdf',
      { type: 'application/pdf' },
    );

    const calls: Array<{
      url: string;
      method: string | undefined;
      credentials: RequestCredentials | undefined;
      headers: Record<string, string>;
      bodySize: number;
    }> = [];

    const mockFetch = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const headersObj = new Headers(init?.headers);
        const headers: Record<string, string> = {};
        headersObj.forEach((value, key) => {
          headers[key] = value;
        });
        calls.push({
          url: String(input),
          method: init?.method,
          credentials: init?.credentials,
          headers,
          bodySize: init?.body instanceof Blob ? init.body.size : 0,
        });
        return new Response(null, { status: 200 });
      },
    );

    const progressEvents: number[] = [];
    const result = await uploadPdfToBunnyStorage({
      file,
      authorization: SAMPLE_AUTH,
      onProgress: (percent) => progressEvents.push(percent),
      fetchImpl: mockFetch as typeof fetch,
    });

    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({
      url: SAMPLE_AUTH.uploadUrl,
      method: 'PUT',
      credentials: 'omit',
      headers: {
        'content-type': 'application/pdf',
        'x-amz-checksum-sha256': 'MV1Cm3cUzttq0ErDEkAUUldpJjBFfzyIJTxb7OrHYCc=',
      },
      bodySize: 4,
    });
    expect(progressEvents).toEqual([0, 100]);
  });

  it('rejects empty or oversized blobs before fetch and handles HTTP, network, and abort errors', async () => {
    const emptyFile = new File([], 'empty.pdf', { type: 'application/pdf' });
    const neverFetch = vi.fn();

    expect(
      await uploadPdfToBunnyStorage({
        file: emptyFile,
        authorization: SAMPLE_AUTH,
        fetchImpl: neverFetch as typeof fetch,
      }),
    ).toEqual({ ok: false, status: 0, reason: 'invalid_response' });
    expect(neverFetch).not.toHaveBeenCalled();

    const smallOverLimitAuth: BunnyStorageDirectUploadAuthorization = {
      ...SAMPLE_AUTH,
      maxSizeBytes: 3,
    };
    const file = new File([new Uint8Array([1, 2, 3, 4])], 'doc.pdf', {
      type: 'application/pdf',
    });
    expect(
      await uploadPdfToBunnyStorage({
        file,
        authorization: smallOverLimitAuth,
        fetchImpl: neverFetch as typeof fetch,
      }),
    ).toEqual({ ok: false, status: 0, reason: 'invalid_response' });
    expect(neverFetch).not.toHaveBeenCalled();

    const httpErrorFetch = vi.fn(
      async () => new Response('Forbidden', { status: 403 }),
    );
    expect(
      await uploadPdfToBunnyStorage({
        file,
        authorization: SAMPLE_AUTH,
        fetchImpl: httpErrorFetch as typeof fetch,
      }),
    ).toEqual({ ok: false, status: 403, reason: 'http_error' });

    const networkErrorFetch = vi.fn(async () => {
      throw new TypeError('Network failure');
    });
    expect(
      await uploadPdfToBunnyStorage({
        file,
        authorization: SAMPLE_AUTH,
        fetchImpl: networkErrorFetch as typeof fetch,
      }),
    ).toEqual({ ok: false, status: 0, reason: 'network_error' });

    const controller = new AbortController();
    controller.abort();
    expect(
      await uploadPdfToBunnyStorage({
        file,
        authorization: SAMPLE_AUTH,
        signal: controller.signal,
        fetchImpl: neverFetch as typeof fetch,
      }),
    ).toEqual({ ok: false, status: 0, reason: 'aborted' });
  });

  it('uploads Quiz image bytes directly via uploadFileToBunnyStorage with image MIME headers and no credentials', async () => {
    const pngFile = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47])],
      'circuit.png',
      { type: 'image/png' },
    );
    const imageAuth: BunnyStorageDirectUploadAuthorization = {
      provider: 'BUNNY_STORAGE',
      method: 'PUT',
      uploadUrl:
        'https://de-s3.storage.bunnycdn.com/ma3afer-zone/courses/1/lectures/2/quiz-images/img.png?X-Amz-Signature=deadbeef',
      headers: {
        'Content-Type': 'image/png',
        'x-amz-checksum-sha256': 'MV1Cm3cUzttq0ErDEkAUUldpJjBFfzyIJTxb7OrHYCc=',
      },
      maxSizeBytes: 5 * 1024 * 1024,
      expiresAt: '2026-12-15T10:15:00.000Z',
    };

    const mockFetch = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        expect(init?.method).toBe('PUT');
        expect(init?.credentials).toBe('omit');
        expect(new Headers(init?.headers).get('content-type')).toBe(
          'image/png',
        );
        return new Response(null, { status: 200 });
      },
    );

    const result = await uploadFileToBunnyStorage({
      file: pngFile,
      authorization: imageAuth,
      fetchImpl: mockFetch as typeof fetch,
    });
    expect(result).toEqual({ ok: true });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
