import { createHash, createHmac } from 'node:crypto';
import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  LECTURE_ATTACHMENT_ERROR_CODES,
  type BunnyStorageDirectUploadAuthorization,
} from '@ma3afer/shared';
import {
  BUNNY_STORAGE_CONFIG,
  type BunnyStorageConfig,
} from './bunny-storage.config';

export interface BunnyStorageObjectMetadata {
  readonly storageKey: string;
  readonly sizeBytes: number;
  readonly contentType: string | null;
  readonly etag: string | null;
}

export interface BunnyStorageAccessAuthorization {
  readonly url: string;
  readonly expiresAt: string;
}

export interface BunnyStorageClient {
  createDirectUploadAuthorization(params: {
    storageKey: string;
    mimeType: string;
    checksumSha256: string;
    maxSizeBytes: number;
    now: Date;
    expiresAt: Date;
  }): BunnyStorageDirectUploadAuthorization;
  readImageHeader(storageKey: string): Promise<Buffer>;
  statObject(params: {
    storageKey: string;
  }): Promise<BunnyStorageObjectMetadata | null>;
  createSignedAccessUrl(params: {
    storageKey: string;
    expiresAt: Date;
  }): BunnyStorageAccessAuthorization;
  deleteObject(params: { storageKey: string }): Promise<void>;
}

export const BUNNY_STORAGE_CLIENT = Symbol('BUNNY_STORAGE_CLIENT');

const STORAGE_HTTP_TIMEOUT_MS = 15_000;
const EMPTY_SHA256_HEX =
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const SAFE_ATTACHMENT_KEY_PATTERN =
  /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.[a-z0-9]+$/;

function throwStorageUnavailable(message: string): never {
  throw new ServiceUnavailableException({
    statusCode: 503,
    error: 'Service Unavailable',
    code: LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_STORAGE_UNAVAILABLE,
    message,
  });
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return createHmac('sha256', key).update(data, 'utf8').digest();
}

function formatAmzTimestamps(now: Date): {
  amzDate: string;
  dateStamp: string;
} {
  const iso = now.toISOString();
  const dateStamp = iso.slice(0, 10).replace(/-/g, '');
  const timeStamp = iso.slice(11, 19).replace(/:/g, '');
  return {
    amzDate: `${dateStamp}T${timeStamp}Z`,
    dateStamp,
  };
}

function signAwsSigV4CanonicalRequest(params: {
  canonicalRequest: string;
  amzDate: string;
  dateStamp: string;
  region: string;
  secretAccessKey: string;
}): { credentialScope: string; signature: string } {
  const credentialScope = `${params.dateStamp}/${params.region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    params.amzDate,
    credentialScope,
    sha256Hex(params.canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${params.secretAccessKey}`, params.dateStamp);
  const kRegion = hmacSha256(kDate, params.region);
  const kService = hmacSha256(kRegion, 's3');
  const signingKey = hmacSha256(kService, 'aws4_request');

  return {
    credentialScope,
    signature: hmacSha256(signingKey, stringToSign).toString('hex'),
  };
}

function buildS3ObjectUrl(
  endpoint: string,
  bucket: string,
  storageKey: string,
): { url: URL; canonicalUri: string } {
  const safeKey = assertSafeAttachmentStorageKey(storageKey);
  const baseUrl = new URL(endpoint);
  const basePath = baseUrl.pathname.replace(/\/+$/, '');
  const encodedBucket = encodeRfc3986(bucket);
  const encodedKey = safeKey.split('/').map(encodeRfc3986).join('/');
  const canonicalUri = `${basePath}/${encodedBucket}/${encodedKey}`;
  const url = new URL(`${baseUrl.origin}${canonicalUri}`);
  return { url, canonicalUri };
}

/**
 * Validates that an Attachment storage key is relative, non-traversing,
 * includes a file extension, and is safe for S3/CDN URL paths.
 */
export function assertSafeAttachmentStorageKey(key: string): string {
  if (
    !key ||
    key.startsWith('/') ||
    key.includes('..') ||
    key.includes('//') ||
    !SAFE_ATTACHMENT_KEY_PATTERN.test(key)
  ) {
    throw new Error(`Unsafe attachment storage key: "${key}"`);
  }
  return key;
}

/**
 * Generates an AWS Signature Version 4 presigned `PUT` URL targeting Bunny Storage's
 * S3-compatible endpoint, signing `content-type;host;x-amz-checksum-sha256` so the browser can upload
 * bytes directly without carrying API credentials or `Content-Length`.
 */
export function createAwsSigV4PresignedPutUrl(params: {
  endpoint: string;
  region: string;
  bucket?: string;
  accessKeyId: string;
  secretAccessKey: string;
  storageKey: string;
  contentType: string;
  checksumSha256: string;
  now: Date;
  expiresInSeconds: number;
}): string {
  if (
    !Number.isInteger(params.expiresInSeconds) ||
    params.expiresInSeconds <= 0
  ) {
    throw new Error(
      `Presigned PUT expiration must be a positive integer in seconds, received: ${params.expiresInSeconds}`,
    );
  }

  const bucket = params.bucket ?? params.accessKeyId;
  const { url, canonicalUri } = buildS3ObjectUrl(
    params.endpoint,
    bucket,
    params.storageKey,
  );
  const { amzDate, dateStamp } = formatAmzTimestamps(params.now);
  const credentialScope = `${dateStamp}/${params.region}/s3/aws4_request`;
  const credential = `${params.accessKeyId}/${credentialScope}`;
  const signedHeaders = 'content-type;host;x-amz-checksum-sha256';
  const normalizedContentType = params.contentType.trim();

  const queryParams: Array<[string, string]> = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', credential],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(params.expiresInSeconds)],
    ['X-Amz-SignedHeaders', signedHeaders],
  ];
  queryParams.sort(([a], [b]) => a.localeCompare(b));

  const canonicalQueryString = queryParams
    .map(([key, value]) => `${encodeRfc3986(key)}=${encodeRfc3986(value)}`)
    .join('&');
  const canonicalHeaders = `content-type:${normalizedContentType}\nhost:${url.host}\nx-amz-checksum-sha256:${params.checksumSha256}\n`;
  const canonicalRequest = [
    'PUT',
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const { signature } = signAwsSigV4CanonicalRequest({
    canonicalRequest,
    amzDate,
    dateStamp,
    region: params.region,
    secretAccessKey: params.secretAccessKey,
  });

  return `${url.origin}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
}

/**
 * Computes AWS Signature Version 4 request headers for server-side `GET`, `HEAD` and
 * `DELETE` requests with an empty payload body.
 */
export function createAwsSigV4AuthHeaders(params: {
  method: 'HEAD' | 'DELETE' | 'GET';
  url: URL;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  now: Date;
}): Record<string, string> {
  const { amzDate, dateStamp } = formatAmzTimestamps(params.now);
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalHeaders = [
    `host:${params.url.host}`,
    `x-amz-content-sha256:${EMPTY_SHA256_HEX}`,
    `x-amz-date:${amzDate}`,
    '',
  ].join('\n');

  const canonicalRequest = [
    params.method,
    params.url.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    EMPTY_SHA256_HEX,
  ].join('\n');

  const { credentialScope, signature } = signAwsSigV4CanonicalRequest({
    canonicalRequest,
    amzDate,
    dateStamp,
    region: params.region,
    secretAccessKey: params.secretAccessKey,
  });

  return {
    Authorization: `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    'x-amz-content-sha256': EMPTY_SHA256_HEX,
    'x-amz-date': amzDate,
  };
}

/**
 * Signs a Bunny CDN Pull Zone URL using Advanced Token Authentication (`HS256-`)
 * so protected PDF Attachments expire quickly and cannot be retrieved via bare
 * public CDN URLs.
 */
export function createBunnyCdnSignedUrl(params: {
  cdnBaseUrl: string;
  tokenAuthKey: string;
  storageKey: string;
  expiresAt: Date;
}): string {
  const safeKey = assertSafeAttachmentStorageKey(params.storageKey);
  const normalizedBaseUrl = params.cdnBaseUrl.replace(/\/+$/, '');
  const url = new URL(`${normalizedBaseUrl}/${safeKey}`);
  const signaturePath = url.pathname;
  const expires = Math.floor(params.expiresAt.getTime() / 1000);
  const digest = hmacSha256(params.tokenAuthKey, `${signaturePath}${expires}`);
  const token = `HS256-${digest.toString('base64url')}`;

  url.searchParams.set('token', token);
  url.searchParams.set('expires', String(expires));
  return url.toString();
}

@Injectable()
export class HttpBunnyStorageClient implements BunnyStorageClient {
  constructor(
    @Inject(BUNNY_STORAGE_CONFIG) private readonly config: BunnyStorageConfig,
  ) {}

  private requireStorageCredentials(): {
    storageZone: string;
    storageAccessKey: string;
  } {
    if (!this.config.storageZone || !this.config.storageAccessKey) {
      throwStorageUnavailable(
        'خدمة تخزين المرفقات (Bunny Storage) غير مهيأة على الخادم حالياً.',
      );
    }
    return {
      storageZone: this.config.storageZone,
      storageAccessKey: this.config.storageAccessKey,
    };
  }

  private requireCdnCredentials(): {
    cdnBaseUrl: string;
    cdnTokenAuthKey: string;
  } {
    if (!this.config.cdnBaseUrl || !this.config.cdnTokenAuthKey) {
      throwStorageUnavailable(
        'خدمة توثيق روابط المرفقات (Bunny CDN) غير مهيأة على الخادم حالياً.',
      );
    }
    return {
      cdnBaseUrl: this.config.cdnBaseUrl,
      cdnTokenAuthKey: this.config.cdnTokenAuthKey,
    };
  }

  createDirectUploadAuthorization(params: {
    storageKey: string;
    mimeType: string;
    checksumSha256: string;
    maxSizeBytes: number;
    now: Date;
    expiresAt: Date;
  }): BunnyStorageDirectUploadAuthorization {
    const { storageZone, storageAccessKey } = this.requireStorageCredentials();
    const expiresInSeconds = Math.floor(
      (params.expiresAt.getTime() - params.now.getTime()) / 1000,
    );
    const uploadUrl = createAwsSigV4PresignedPutUrl({
      endpoint: this.config.s3Endpoint,
      region: this.config.storageRegion,
      bucket: storageZone,
      accessKeyId: storageZone,
      secretAccessKey: storageAccessKey,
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

  // Validate direct uploads without moving the entire file through the API.
  async readImageHeader(storageKey: string): Promise<Buffer> {
    const { storageZone, storageAccessKey } = this.requireStorageCredentials();
    const { url } = buildS3ObjectUrl(
      this.config.s3Endpoint,
      storageZone,
      storageKey,
    );
    const headers = createAwsSigV4AuthHeaders({
      method: 'GET',
      url,
      region: this.config.storageRegion,
      accessKeyId: storageZone,
      secretAccessKey: storageAccessKey,
      now: new Date(),
    });
    try {
      const response = await fetch(url, {
        headers: { ...headers, Range: 'bytes=0-11' },
        signal: AbortSignal.timeout(STORAGE_HTTP_TIMEOUT_MS),
      });
      if (!response.ok || !response.body) throw new Error();
      const reader = response.body.getReader();
      const header = Buffer.alloc(12);
      let offset = 0;
      try {
        while (offset < header.length) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = value.subarray(0, header.length - offset);
          header.set(chunk, offset);
          offset += chunk.length;
        }
        return header.subarray(0, offset);
      } finally {
        await reader.cancel();
      }
    } catch {
      throwStorageUnavailable('تعذر التحقق من نوع الصورة المرفوعة.');
    }
  }

  async statObject(params: {
    storageKey: string;
  }): Promise<BunnyStorageObjectMetadata | null> {
    const { storageZone, storageAccessKey } = this.requireStorageCredentials();
    const { url } = buildS3ObjectUrl(
      this.config.s3Endpoint,
      storageZone,
      params.storageKey,
    );
    const headers = createAwsSigV4AuthHeaders({
      method: 'HEAD',
      url,
      region: this.config.storageRegion,
      accessKeyId: storageZone,
      secretAccessKey: storageAccessKey,
      now: new Date(),
    });

    let response: Response;
    try {
      response = await fetch(url.toString(), {
        method: 'HEAD',
        headers,
        signal: AbortSignal.timeout(STORAGE_HTTP_TIMEOUT_MS),
      });
    } catch {
      throwStorageUnavailable(
        'تعذر الاتصال بوحدة تخزين المرفقات للتحقق من اكتمال الرفع.',
      );
    }

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throwStorageUnavailable(
        'تعذر التحقق من الملف المرفوع في وحدة التخزين حالياً.',
      );
    }

    const rawLength = response.headers.get('content-length')?.trim();
    if (!rawLength || !/^\d+$/.test(rawLength)) {
      throwStorageUnavailable(
        'استجابة وحدة التخزين لا تتضمن حجم الملف المرفوع.',
      );
    }
    const sizeBytes = Number.parseInt(rawLength, 10);
    if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 0) {
      throwStorageUnavailable(
        'استجابة وحدة التخزين تتضمن حجماً غير صالح للملف المرفوع.',
      );
    }

    const rawContentType = response.headers
      .get('content-type')
      ?.split(';')[0]
      ?.trim()
      .toLowerCase();

    return {
      storageKey: params.storageKey,
      sizeBytes,
      contentType: rawContentType || null,
      etag: response.headers.get('etag')?.trim() || null,
    };
  }

  createSignedAccessUrl(params: {
    storageKey: string;
    expiresAt: Date;
  }): BunnyStorageAccessAuthorization {
    const { cdnBaseUrl, cdnTokenAuthKey } = this.requireCdnCredentials();
    const url = createBunnyCdnSignedUrl({
      cdnBaseUrl,
      tokenAuthKey: cdnTokenAuthKey,
      storageKey: params.storageKey,
      expiresAt: params.expiresAt,
    });

    return {
      url,
      expiresAt: params.expiresAt.toISOString(),
    };
  }

  async deleteObject(params: { storageKey: string }): Promise<void> {
    if (!this.config.storageZone || !this.config.storageAccessKey) {
      return;
    }

    const { url } = buildS3ObjectUrl(
      this.config.s3Endpoint,
      this.config.storageZone,
      params.storageKey,
    );
    const headers = createAwsSigV4AuthHeaders({
      method: 'DELETE',
      url,
      region: this.config.storageRegion,
      accessKeyId: this.config.storageZone,
      secretAccessKey: this.config.storageAccessKey,
      now: new Date(),
    });

    await fetch(url.toString(), {
      method: 'DELETE',
      headers,
      signal: AbortSignal.timeout(STORAGE_HTTP_TIMEOUT_MS),
    }).catch(() => undefined);
  }
}
