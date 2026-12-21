import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { BunnyStorageDirectUploadAuthorization } from '@ma3afer/shared';
import {
  createAwsSigV4PresignedPutUrl,
  createBunnyCdnSignedUrl,
  type BunnyStorageAccessAuthorization,
  type BunnyStorageClient,
  type BunnyStorageObjectMetadata,
} from '../../src/bunny-storage/bunny-storage.client';

export interface FakeBunnyStorageObject {
  readonly storageKey: string;
  readonly bytes: Buffer;
  readonly contentType: string | null;
  readonly etag: string;
}

function parseAmzDateUtc(amzDate: string): Date | null {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(amzDate);
  if (!match) {
    return null;
  }
  const [, year, month, day, hour, minute, second] = match;
  return new Date(
    Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
    ),
  );
}

/**
 * In-memory fake Bunny Storage + Bunny CDN Pull Zone boundary for behavioral
 * E2E tests. Enforces AWS SigV4 presigned `PUT` URLs, `HEAD` object stat, and
 * Bunny CDN `HS256-` Token Authentication without external network calls.
 */
export class FakeBunnyStorageClient implements BunnyStorageClient {
  readonly storageZone = 'ma3afer-attachments-test';
  readonly storageRegion = 'de';
  readonly s3Endpoint = 'https://de-s3.storage.bunnycdn.test';
  readonly cdnBaseUrl = 'https://cdn.mo3afer.test';

  private readonly storageAccessKey = 'fake-bunny-storage-access-key';
  private readonly cdnTokenAuthKey = 'fake-bunny-cdn-token-auth-key';

  private sequence = 0;
  readonly objects = new Map<string, FakeBunnyStorageObject>();
  readonly deletedStorageKeys: string[] = [];
  readonly directPutAttempts: Array<{ uploadUrl: string; status: number }> = [];
  statCallCount = 0;
  failNextDirectUploadAuthError: Error | null = null;
  failNextStatError: Error | null = null;

  clear(): void {
    this.sequence = 0;
    this.objects.clear();
    this.deletedStorageKeys.length = 0;
    this.directPutAttempts.length = 0;
    this.statCallCount = 0;
    this.failNextDirectUploadAuthError = null;
    this.failNextStatError = null;
  }

  createDirectUploadAuthorization(params: {
    storageKey: string;
    mimeType: string;
    checksumSha256: string;
    maxSizeBytes: number;
    now: Date;
    expiresAt: Date;
  }): BunnyStorageDirectUploadAuthorization {
    if (this.failNextDirectUploadAuthError) {
      const error = this.failNextDirectUploadAuthError;
      this.failNextDirectUploadAuthError = null;
      throw error;
    }

    const expiresInSeconds = Math.floor(
      (params.expiresAt.getTime() - params.now.getTime()) / 1000,
    );
    const uploadUrl = createAwsSigV4PresignedPutUrl({
      endpoint: this.s3Endpoint,
      region: this.storageRegion,
      accessKeyId: this.storageZone,
      secretAccessKey: this.storageAccessKey,
      storageKey: params.storageKey,
      contentType: params.mimeType,
      checksumSha256: params.checksumSha256,
      now: params.now,
      expiresInSeconds,
    });

    return {
      provider: 'BUNNY_STORAGE',
      method: 'PUT',
      uploadUrl,
      headers: {
        'Content-Type': params.mimeType,
        'x-amz-checksum-sha256': params.checksumSha256,
      },
      maxSizeBytes: params.maxSizeBytes,
      expiresAt: params.expiresAt.toISOString(),
    };
  }

  readImage(storageKey: string, sizeBytes: number) {
    const { url } = this.createSignedAccessUrl({
      storageKey,
      expiresAt: new Date(Date.now() + 30000),
    });
    const { body } = this.requestCdnUrl(url, new Date());
    if (!body || body.length !== sizeBytes)
      return Promise.reject(new Error('Image unavailable'));
    return Promise.resolve(body);
  }

  statObject(params: {
    storageKey: string;
  }): Promise<BunnyStorageObjectMetadata | null> {
    this.statCallCount += 1;
    if (this.failNextStatError) {
      const error = this.failNextStatError;
      this.failNextStatError = null;
      return Promise.reject(error);
    }
    const existing = this.objects.get(params.storageKey);
    if (!existing) {
      return Promise.resolve(null);
    }
    return Promise.resolve({
      storageKey: existing.storageKey,
      sizeBytes: existing.bytes.byteLength,
      contentType: existing.contentType,
      etag: existing.etag,
    });
  }

  createSignedAccessUrl(params: {
    storageKey: string;
    expiresAt: Date;
  }): BunnyStorageAccessAuthorization {
    const url = createBunnyCdnSignedUrl({
      cdnBaseUrl: this.cdnBaseUrl,
      tokenAuthKey: this.cdnTokenAuthKey,
      storageKey: params.storageKey,
      expiresAt: params.expiresAt,
    });
    return {
      url,
      expiresAt: params.expiresAt.toISOString(),
    };
  }

  deleteObject(params: { storageKey: string }): Promise<void> {
    this.objects.delete(params.storageKey);
    this.deletedStorageKeys.push(params.storageKey);
    return Promise.resolve();
  }

  simulateBrowserDirectPut(
    auth: BunnyStorageDirectUploadAuthorization,
    bytes: Buffer,
    now: Date,
    options: { contentTypeOverride?: string; methodOverride?: string } = {},
  ): { status: number; stored: boolean; storageKey?: string } {
    const method = options.methodOverride ?? auth.method;
    if (method !== 'PUT') {
      this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status: 403 });
      return { status: 403, stored: false };
    }

    let parsed: URL;
    try {
      parsed = new URL(auth.uploadUrl);
    } catch {
      this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status: 403 });
      return { status: 403, stored: false };
    }

    const bucketPrefix = `/${this.storageZone}/`;
    if (
      parsed.origin !== this.s3Endpoint ||
      !parsed.pathname.startsWith(bucketPrefix)
    ) {
      this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status: 403 });
      return { status: 403, stored: false };
    }

    const storageKey = decodeURIComponent(
      parsed.pathname.slice(bucketPrefix.length),
    );
    const algorithm = parsed.searchParams.get('X-Amz-Algorithm');
    const credentialRaw = parsed.searchParams.get('X-Amz-Credential');
    const amzDateRaw = parsed.searchParams.get('X-Amz-Date');
    const expiresRaw = parsed.searchParams.get('X-Amz-Expires');
    const signedHeaders = parsed.searchParams.get('X-Amz-SignedHeaders');
    const providedSig = parsed.searchParams.get('X-Amz-Signature');

    if (
      algorithm !== 'AWS4-HMAC-SHA256' ||
      !credentialRaw ||
      !amzDateRaw ||
      !expiresRaw ||
      !/^\d+$/.test(expiresRaw) ||
      signedHeaders !== 'content-type;host;x-amz-checksum-sha256' ||
      !providedSig ||
      !/^[0-9a-f]{64}$/.test(providedSig)
    ) {
      this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status: 403 });
      return { status: 403, stored: false };
    }

    const signedAt = parseAmzDateUtc(amzDateRaw);
    const expiresInSeconds = Number.parseInt(expiresRaw, 10);
    if (!signedAt || expiresInSeconds <= 0) {
      this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status: 403 });
      return { status: 403, stored: false };
    }

    const expiryTimeMs = signedAt.getTime() + expiresInSeconds * 1000;
    if (now.getTime() < signedAt.getTime() || now.getTime() >= expiryTimeMs) {
      this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status: 403 });
      return { status: 403, stored: false };
    }

    const contentType =
      options.contentTypeOverride ??
      auth.headers['Content-Type'] ??
      'application/octet-stream';

    const checksumSha256 = auth.headers['x-amz-checksum-sha256'];
    if (!checksumSha256) {
      this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status: 403 });
      return { status: 403, stored: false };
    }
    let expectedUrl: URL;
    try {
      expectedUrl = new URL(
        createAwsSigV4PresignedPutUrl({
          endpoint: this.s3Endpoint,
          region: this.storageRegion,
          bucket: this.storageZone,
          accessKeyId: this.storageZone,
          secretAccessKey: this.storageAccessKey,
          storageKey,
          contentType,
          checksumSha256,
          now: signedAt,
          expiresInSeconds,
        }),
      );
    } catch {
      this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status: 403 });
      return { status: 403, stored: false };
    }

    const expectedCredential = expectedUrl.searchParams.get('X-Amz-Credential');
    const expectedSig = expectedUrl.searchParams.get('X-Amz-Signature');
    if (
      credentialRaw !== expectedCredential ||
      !expectedSig ||
      !timingSafeEqual(
        Buffer.from(providedSig, 'hex'),
        Buffer.from(expectedSig, 'hex'),
      )
    ) {
      this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status: 403 });
      return { status: 403, stored: false };
    }

    if (
      createHash('sha256').update(bytes).digest('base64') !== checksumSha256
    ) {
      this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status: 400 });
      return { status: 400, stored: false };
    }
    this.sequence += 1;
    this.objects.set(storageKey, {
      storageKey,
      bytes: Buffer.from(bytes),
      contentType,
      etag: `"fake-etag-${this.sequence}"`,
    });
    this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status: 200 });
    return { status: 200, stored: true, storageKey };
  }

  simulateUnsuccessfulDirectPut(
    auth: BunnyStorageDirectUploadAuthorization,
    status = 500,
  ): { status: number; stored: false } {
    this.directPutAttempts.push({ uploadUrl: auth.uploadUrl, status });
    return { status, stored: false };
  }

  buildPublicCdnUrl(storageKey: string): string {
    return `${this.cdnBaseUrl}/${storageKey}`;
  }

  buildRawStorageUrl(storageKey: string): string {
    return `${this.s3Endpoint}/${this.storageZone}/${storageKey}`;
  }

  requestCdnUrl(
    url: string,
    now: Date,
  ): { status: number; body?: Buffer; contentType?: string | null } {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return { status: 403 };
    }

    if (parsed.origin !== this.cdnBaseUrl || parsed.pathname.length <= 1) {
      return { status: 403 };
    }

    const token = parsed.searchParams.get('token');
    const expiresRaw = parsed.searchParams.get('expires');
    if (!token || !expiresRaw || !/^\d+$/.test(expiresRaw)) {
      return { status: 403 };
    }

    const expires = Number.parseInt(expiresRaw, 10);
    if (expires <= Math.floor(now.getTime() / 1000)) {
      return { status: 403 };
    }

    const digest = createHmac('sha256', this.cdnTokenAuthKey)
      .update(`${parsed.pathname}${expires}`, 'utf8')
      .digest();
    const expectedToken = `HS256-${digest.toString('base64url')}`;
    const providedBuf = Buffer.from(token, 'utf8');
    const expectedBuf = Buffer.from(expectedToken, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return { status: 403 };
    }

    const storageKey = decodeURIComponent(parsed.pathname.slice(1));
    const object = this.objects.get(storageKey);
    if (!object) {
      return { status: 404 };
    }

    return {
      status: 200,
      body: Buffer.from(object.bytes),
      contentType: object.contentType,
    };
  }

  requestRawStorageUrl(
    url: string,
    headers: Record<string, string> = {},
  ): { status: number; body?: Buffer } {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return { status: 403 };
    }

    const bucketPrefix = `/${this.storageZone}/`;
    if (
      parsed.origin !== this.s3Endpoint ||
      !parsed.pathname.startsWith(bucketPrefix)
    ) {
      return { status: 403 };
    }

    const providedAccessKey = headers.AccessKey ?? headers.accesskey;
    if (providedAccessKey !== this.storageAccessKey) {
      return { status: 401 };
    }

    const storageKey = decodeURIComponent(
      parsed.pathname.slice(bucketPrefix.length),
    );
    const object = this.objects.get(storageKey);
    if (!object) {
      return { status: 404 };
    }

    return {
      status: 200,
      body: Buffer.from(object.bytes),
    };
  }
}
