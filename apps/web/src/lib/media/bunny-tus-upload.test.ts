import type { BunnyDirectUploadAuthorization } from '@ma3afer/shared';
import { describe, expect, it, vi } from 'vitest';
import { uploadVideoToBunnyTus } from './bunny-tus-upload';

const SAMPLE_AUTH: BunnyDirectUploadAuthorization = {
  provider: 'BUNNY_STREAM',
  protocol: 'TUS',
  endpoint: 'https://video.bunnycdn.com/tusupload',
  libraryId: '12345',
  videoId: '0a1b2c3d-4e5f-6789-abcd-ef0123456789',
  authorizationSignature: 'deadbeefsignature',
  authorizationExpire: 1797250000,
  expiresAt: '2026-12-14T11:00:00.000Z',
};

describe('uploadVideoToBunnyTus', () => {
  it('creates a TUS upload with UTF-8 base64 Arabic title metadata and streams chunks via PATCH with Bunny headers', async () => {
    const fileBytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const file = new File([fileBytes], 'المحاضرة-الأولى.mp4', {
      type: 'video/mp4',
    });

    const calls: Array<{
      url: string;
      method: string;
      headers: Record<string, string>;
      bodySize: number;
    }> = [];

    const mockFetch = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        const headersObj = new Headers(init?.headers);
        const headers: Record<string, string> = {};
        headersObj.forEach((value, key) => {
          headers[key] = value;
        });
        const body = init?.body;
        const bodySize = body instanceof Blob ? body.size : 0;

        calls.push({ url, method, headers, bodySize });

        if (method === 'POST') {
          return new Response(null, {
            status: 201,
            headers: {
              Location: '/tusupload/upload-session-1',
            },
          });
        }

        const currentOffset = Number(headers['upload-offset'] ?? '0');
        const nextOffset = currentOffset + bodySize;
        return new Response(null, {
          status: 204,
          headers: {
            'Upload-Offset': String(nextOffset),
          },
        });
      },
    );

    const progressEvents: number[] = [];
    const result = await uploadVideoToBunnyTus({
      file,
      title: 'شرح قانون أوم',
      authorization: SAMPLE_AUTH,
      chunkSizeBytes: 4,
      onProgress: (percent) => progressEvents.push(percent),
      fetchImpl: mockFetch as typeof fetch,
    });

    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(4);

    const createCall = calls[0]!;
    expect(createCall.url).toBe('https://video.bunnycdn.com/tusupload');
    expect(createCall.method).toBe('POST');
    expect(createCall.headers['tus-resumable']).toBe('1.0.0');
    expect(createCall.headers['upload-length']).toBe('10');
    expect(createCall.headers['authorizationsignature']).toBe(
      SAMPLE_AUTH.authorizationSignature,
    );
    expect(createCall.headers['authorizationexpire']).toBe(
      String(SAMPLE_AUTH.authorizationExpire),
    );
    expect(createCall.headers['videoid']).toBe(SAMPLE_AUTH.videoId);
    expect(createCall.headers['libraryid']).toBe(SAMPLE_AUTH.libraryId);

    const metadata = createCall.headers['upload-metadata'] ?? '';
    const titleEntry = metadata
      .split(',')
      .find((entry) => entry.startsWith('title '));
    expect(titleEntry).toBeDefined();
    const decodedTitle = Buffer.from(
      titleEntry!.slice('title '.length),
      'base64',
    ).toString('utf8');
    expect(decodedTitle).toBe('شرح قانون أوم');

    expect(calls[1]).toMatchObject({
      url: 'https://video.bunnycdn.com/tusupload/upload-session-1',
      method: 'PATCH',
      bodySize: 4,
    });
    expect(calls[1]?.headers['upload-offset']).toBe('0');
    expect(calls[1]?.headers['content-type']).toBe(
      'application/offset+octet-stream',
    );
    expect(calls[2]).toMatchObject({
      method: 'PATCH',
      bodySize: 4,
    });
    expect(calls[2]?.headers['upload-offset']).toBe('4');
    expect(calls[3]).toMatchObject({
      method: 'PATCH',
      bodySize: 2,
    });
    expect(calls[3]?.headers['upload-offset']).toBe('8');

    expect(progressEvents).toEqual([0, 40, 80, 100]);
  });

  it('handles HTTP failures, stalled Upload-Offset, network errors, and aborts cleanly', async () => {
    const file = new File([new Uint8Array([1, 2, 3, 4])], 'demo.mp4', {
      type: 'video/mp4',
    });

    const httpErrorFetch = vi.fn(
      async () => new Response('Forbidden', { status: 403 }),
    );
    expect(
      await uploadVideoToBunnyTus({
        file,
        title: 'فيديو',
        authorization: SAMPLE_AUTH,
        fetchImpl: httpErrorFetch as typeof fetch,
      }),
    ).toEqual({ ok: false, status: 403, reason: 'http_error' });

    const networkErrorFetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(
      await uploadVideoToBunnyTus({
        file,
        title: 'فيديو',
        authorization: SAMPLE_AUTH,
        fetchImpl: networkErrorFetch as typeof fetch,
      }),
    ).toEqual({ ok: false, status: 0, reason: 'network_error' });

    const stalledFetch = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        if ((init?.method ?? 'GET') === 'POST') {
          return new Response(null, {
            status: 201,
            headers: { Location: 'https://video.bunnycdn.com/tusupload/s1' },
          });
        }
        return new Response(null, {
          status: 204,
          headers: { 'Upload-Offset': '0' },
        });
      },
    );
    expect(
      await uploadVideoToBunnyTus({
        file,
        title: 'فيديو',
        authorization: SAMPLE_AUTH,
        fetchImpl: stalledFetch as typeof fetch,
      }),
    ).toEqual({ ok: false, status: 204, reason: 'invalid_response' });

    const controller = new AbortController();
    controller.abort();
    expect(
      await uploadVideoToBunnyTus({
        file,
        title: 'فيديو',
        authorization: SAMPLE_AUTH,
        signal: controller.signal,
        fetchImpl: networkErrorFetch as typeof fetch,
      }),
    ).toEqual({ ok: false, status: 0, reason: 'aborted' });
  });
});
