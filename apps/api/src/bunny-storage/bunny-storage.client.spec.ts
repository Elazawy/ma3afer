import { ServiceUnavailableException } from '@nestjs/common';
import { MAX_ATTACHMENT_FILE_SIZE_BYTES } from '@ma3afer/shared';
import {
  HttpBunnyStorageClient,
  assertSafeAttachmentStorageKey,
  createAwsSigV4AuthHeaders,
  createAwsSigV4PresignedPutUrl,
  createBunnyCdnSignedUrl,
} from './bunny-storage.client';
import type { BunnyStorageConfig } from './bunny-storage.config';

const checksumSha256 = '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=';
const BASE_CONFIG: BunnyStorageConfig = {
  storageZone: 'ma3afer-zone',
  storageAccessKey: 'storage-secret-key',
  storageRegion: 'de',
  s3Endpoint: 'https://de-s3.storage.bunnycdn.com',
  cdnBaseUrl: 'https://cdn.mo3afer.com',
  cdnTokenAuthKey: 'cdn-token-secret',
  uploadTtlSeconds: 900,
  accessTtlSeconds: 300,
};

describe('HttpBunnyStorageClient & Bunny Storage signing helpers', () => {
  it('validates safe relative attachment storage keys and rejects traversal', () => {
    expect(
      assertSafeAttachmentStorageKey(
        'courses/course-1/lectures/lecture-1/attachments/file-1.pdf',
      ),
    ).toBe('courses/course-1/lectures/lecture-1/attachments/file-1.pdf');

    for (const unsafe of [
      '',
      '/courses/a.pdf',
      'courses/../secret.pdf',
      'courses//a.pdf',
      'courses/a',
      'courses/file with spaces.pdf',
    ]) {
      expect(() => assertSafeAttachmentStorageKey(unsafe)).toThrow();
    }
  });

  it('computes AWS SigV4 presigned PUT URL with content-type, host and checksum headers and without exposing storageAccessKey', () => {
    const client = new HttpBunnyStorageClient(BASE_CONFIG);
    const now = new Date('2026-12-14T10:00:00.000Z');
    const expiresAt = new Date('2026-12-14T10:15:00.000Z');
    const storageKey =
      'courses/course-1/lectures/lecture-1/attachments/file-1.pdf';

    const auth = client.createDirectUploadAuthorization({
      storageKey,
      checksumSha256,
      mimeType: 'application/pdf',
      maxSizeBytes: MAX_ATTACHMENT_FILE_SIZE_BYTES,
      now,
      expiresAt,
    });

    expect(auth).toEqual({
      provider: 'BUNNY_STORAGE',
      method: 'PUT',
      uploadUrl:
        'https://de-s3.storage.bunnycdn.com/ma3afer-zone/courses/course-1/lectures/lecture-1/attachments/file-1.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=ma3afer-zone%2F20261214%2Fde%2Fs3%2Faws4_request&X-Amz-Date=20261214T100000Z&X-Amz-Expires=900&X-Amz-SignedHeaders=content-type%3Bhost%3Bx-amz-checksum-sha256&X-Amz-Signature=9fdaf531b214272bf966bbe825550df2d6739843df75b698d803a51c4e9501fb',
      headers: {
        'Content-Type': 'application/pdf',
        'x-amz-checksum-sha256': checksumSha256,
      },
      maxSizeBytes: MAX_ATTACHMENT_FILE_SIZE_BYTES,
      expiresAt: expiresAt.toISOString(),
    });
    expect(JSON.stringify(auth)).not.toContain('storage-secret-key');

    const directHelperUrl = createAwsSigV4PresignedPutUrl({
      endpoint: 'https://de-s3.storage.bunnycdn.com',
      region: 'de',
      accessKeyId: 'ma3afer-zone',
      secretAccessKey: 'storage-secret-key',
      storageKey,
      checksumSha256,
      contentType: 'application/pdf',
      now,
      expiresInSeconds: 900,
    });
    expect(directHelperUrl).toBe(auth.uploadUrl);
  });

  it('computes Bunny CDN Advanced Token Auth HS256 signed URL without exposing cdnTokenAuthKey', () => {
    const client = new HttpBunnyStorageClient(BASE_CONFIG);
    const expiresAt = new Date(1797250000 * 1000);
    const storageKey =
      'courses/course-1/lectures/lecture-1/attachments/file-1.pdf';

    const access = client.createSignedAccessUrl({
      storageKey,
      expiresAt,
    });

    expect(access).toEqual({
      url: 'https://cdn.mo3afer.com/courses/course-1/lectures/lecture-1/attachments/file-1.pdf?token=HS256-GjD8VpqqwUDkqlEMvt2je7uQ_-9n9iJSmXFnNs4XkKY&expires=1797250000',
      expiresAt: expiresAt.toISOString(),
    });
    expect(JSON.stringify(access)).not.toContain('cdn-token-secret');

    expect(
      createBunnyCdnSignedUrl({
        cdnBaseUrl: 'https://cdn.mo3afer.com/',
        tokenAuthKey: 'cdn-token-secret',
        storageKey,
        expiresAt,
      }),
    ).toBe(access.url);
  });

  it('signs the full CDN path, including a configured prefix', () => {
    const common = {
      tokenAuthKey: 'test-key',
      expiresAt: new Date('2026-12-14T10:00:00Z'),
    };
    expect(
      createBunnyCdnSignedUrl({
        ...common,
        cdnBaseUrl: 'https://cdn.example.com/files/',
        storageKey: 'courses/book.pdf',
      }),
    ).toBe(
      createBunnyCdnSignedUrl({
        ...common,
        cdnBaseUrl: 'https://cdn.example.com',
        storageKey: 'files/courses/book.pdf',
      }),
    );
  });

  it('computes AWS SigV4 authorization headers for server-side HEAD/DELETE requests', () => {
    const now = new Date('2026-12-14T10:00:00.000Z');
    const url = new URL(
      'https://de-s3.storage.bunnycdn.com/ma3afer-zone/courses/course-1/lectures/lecture-1/attachments/file-1.pdf',
    );
    const headers = createAwsSigV4AuthHeaders({
      method: 'HEAD',
      url,
      region: 'de',
      accessKeyId: 'ma3afer-zone',
      secretAccessKey: 'storage-secret-key',
      now,
    });

    expect(headers['x-amz-date']).toBe('20261214T100000Z');
    expect(headers['x-amz-content-sha256']).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(headers.Authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=ma3afer-zone\/20261214\/de\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/,
    );
  });

  it('fails closed with ServiceUnavailableException when storage or CDN secrets are unconfigured', async () => {
    const unconfiguredStorage = new HttpBunnyStorageClient({
      ...BASE_CONFIG,
      storageZone: undefined,
      storageAccessKey: undefined,
    });
    const now = new Date('2026-12-14T10:00:00.000Z');
    const expiresAt = new Date('2026-12-14T10:15:00.000Z');
    const storageKey =
      'courses/course-1/lectures/lecture-1/attachments/file-1.pdf';

    expect(() =>
      unconfiguredStorage.createDirectUploadAuthorization({
        storageKey,
        checksumSha256,
        mimeType: 'application/pdf',
        maxSizeBytes: MAX_ATTACHMENT_FILE_SIZE_BYTES,
        now,
        expiresAt,
      }),
    ).toThrow(ServiceUnavailableException);

    await expect(
      unconfiguredStorage.statObject({ storageKey }),
    ).rejects.toThrow(ServiceUnavailableException);

    const unconfiguredCdn = new HttpBunnyStorageClient({
      ...BASE_CONFIG,
      cdnBaseUrl: undefined,
      cdnTokenAuthKey: undefined,
    });

    expect(() =>
      unconfiguredCdn.createSignedAccessUrl({
        storageKey,
        expiresAt,
      }),
    ).toThrow(ServiceUnavailableException);
  });

  it('uses HEAD only in statObject and handles 404, valid metadata, and upstream failures', async () => {
    const originalFetch = globalThis.fetch;
    const storageKey =
      'courses/course-1/lectures/lecture-1/attachments/file-1.pdf';

    try {
      const fetchMock = jest
        .fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
        .mockResolvedValueOnce(new Response(null, { status: 404 }))
        .mockResolvedValueOnce(
          new Response(null, {
            status: 200,
            headers: {
              'content-length': '20480',
              'content-type': 'application/pdf; charset=binary',
              etag: '"abc123"',
            },
          }),
        )
        .mockResolvedValueOnce(new Response(null, { status: 502 }));

      globalThis.fetch = fetchMock as typeof fetch;
      const client = new HttpBunnyStorageClient(BASE_CONFIG);

      await expect(client.statObject({ storageKey })).resolves.toBeNull();
      expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('HEAD');

      await expect(client.statObject({ storageKey })).resolves.toEqual({
        storageKey,
        sizeBytes: 20480,
        contentType: 'application/pdf',
        etag: '"abc123"',
      });

      await expect(client.statObject({ storageKey })).rejects.toThrow(
        ServiceUnavailableException,
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
