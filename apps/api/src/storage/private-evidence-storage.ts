import { randomUUID } from 'node:crypto';
import {
  mkdir,
  readFile,
  rename,
  rm,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
  MAX_NATIONAL_ID_SIZE_BYTES,
  TEACHER_APPLICATION_ERROR_CODES,
} from '@ma3afer/shared';

export interface StoredEvidenceObject {
  readonly body: Buffer;
  readonly mimeType: string;
}

export interface PrivateEvidenceStorage {
  putObject(params: {
    key: string;
    body: Buffer;
    mimeType: string;
  }): Promise<void>;
  getObject(key: string): Promise<StoredEvidenceObject | null>;
  deleteObject(key: string): Promise<void>;
}

export const PRIVATE_EVIDENCE_STORAGE = Symbol('PRIVATE_EVIDENCE_STORAGE');

const SAFE_EVIDENCE_KEY_PATTERN =
  /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*(?:\.[a-z0-9]+)?$/;
const STORAGE_HTTP_TIMEOUT_MS = 15_000;

function throwStorageUnavailable(message: string): never {
  throw new ServiceUnavailableException({
    statusCode: 503,
    error: 'Service Unavailable',
    code: TEACHER_APPLICATION_ERROR_CODES.EVIDENCE_STORAGE_UNAVAILABLE,
    message,
  });
}

/**
 * Validates that a storage object key is relative, non-traversing, and safe for
 * both URL paths and local filesystem resolution.
 */
export function assertSafeEvidenceKey(key: string): string {
  if (
    !key ||
    key.startsWith('/') ||
    key.includes('..') ||
    key.includes('//') ||
    !SAFE_EVIDENCE_KEY_PATTERN.test(key)
  ) {
    throw new Error(`Unsafe private evidence storage key: "${key}"`);
  }
  return key;
}

/**
 * Stores private evidence objects in a private Bunny Storage zone via HTTPS.
 */
@Injectable()
export class BunnyPrivateEvidenceStorage implements PrivateEvidenceStorage {
  constructor(
    private readonly host: string,
    private readonly zone: string,
    private readonly accessKey: string,
  ) {}

  private buildObjectUrl(rawKey: string): string {
    const key = assertSafeEvidenceKey(rawKey);
    const encodedSegments = key
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    return `https://${this.host}/${encodeURIComponent(this.zone)}/${encodedSegments}`;
  }

  async putObject(params: {
    key: string;
    body: Buffer;
    mimeType: string;
  }): Promise<void> {
    const url = this.buildObjectUrl(params.key);
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'PUT',
        headers: {
          AccessKey: this.accessKey,
          'Content-Type': params.mimeType,
        },
        body: new Uint8Array(params.body),
        signal: AbortSignal.timeout(STORAGE_HTTP_TIMEOUT_MS),
      });
    } catch {
      throwStorageUnavailable(
        'تعذر الاتصال بخدمة حفظ المستندات الخاصة حالياً. يرجى المحاولة مرة أخرى.',
      );
    }

    if (!response.ok) {
      throwStorageUnavailable(
        'تعذر حفظ مستند الهوية في وحدة التخزين الخاصة. يرجى المحاولة مرة أخرى.',
      );
    }
  }

  async getObject(key: string): Promise<StoredEvidenceObject | null> {
    const url = this.buildObjectUrl(key);
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          AccessKey: this.accessKey,
        },
        signal: AbortSignal.timeout(STORAGE_HTTP_TIMEOUT_MS),
      });
    } catch {
      throwStorageUnavailable(
        'تعذر الوصول إلى وحدة تخزين المستندات الخاصة حالياً.',
      );
    }

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throwStorageUnavailable(
        'تعذر قراءة مستند الهوية من وحدة التخزين الخاصة حالياً.',
      );
    }

    const declaredLength = response.headers.get('content-length');
    if (
      declaredLength &&
      /^\d+$/.test(declaredLength.trim()) &&
      Number.parseInt(declaredLength.trim(), 10) > MAX_NATIONAL_ID_SIZE_BYTES
    ) {
      throwStorageUnavailable(
        'حجم مستند الهوية المخزن يتجاوز الحد الأقصى المسموح.',
      );
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_NATIONAL_ID_SIZE_BYTES) {
      throwStorageUnavailable(
        'حجم مستند الهوية المخزن يتجاوز الحد الأقصى المسموح.',
      );
    }

    const contentType =
      response.headers.get('content-type')?.split(';')[0]?.trim() ||
      'application/octet-stream';

    return {
      body: Buffer.from(arrayBuffer),
      mimeType: contentType,
    };
  }

  async deleteObject(key: string): Promise<void> {
    const url = this.buildObjectUrl(key);
    try {
      const response = await fetch(url, {
        method: 'DELETE',
        headers: {
          AccessKey: this.accessKey,
        },
        signal: AbortSignal.timeout(STORAGE_HTTP_TIMEOUT_MS),
      });
      if (!response.ok && response.status !== 404) {
        throwStorageUnavailable(
          'تعذر حذف مستند الهوية من وحدة التخزين الخاصة.',
        );
      }
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      throwStorageUnavailable(
        'تعذر الاتصال بوحدة التخزين الخاصة لحذف المستند.',
      );
    }
  }
}

/**
 * Local private disk adapter for non-production development environments when
 * Bunny Storage credentials are not configured.
 */
@Injectable()
export class LocalDiskPrivateEvidenceStorage implements PrivateEvidenceStorage {
  private readonly rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = resolve(rootDir);
  }

  private resolveObjectPaths(rawKey: string): {
    dataPath: string;
    metaPath: string;
  } {
    const key = assertSafeEvidenceKey(rawKey);
    const dataPath = resolve(this.rootDir, key);
    const metaPath = `${dataPath}.meta.json`;
    const rootPrefix = `${this.rootDir}${sep}`;
    if (!dataPath.startsWith(rootPrefix) || !metaPath.startsWith(rootPrefix)) {
      throw new Error(`Resolved evidence path escapes root directory: ${key}`);
    }
    return { dataPath, metaPath };
  }

  async putObject(params: {
    key: string;
    body: Buffer;
    mimeType: string;
  }): Promise<void> {
    const { dataPath, metaPath } = this.resolveObjectPaths(params.key);
    await mkdir(dirname(dataPath), { recursive: true, mode: 0o700 });

    const tmpDataPath = `${dataPath}.${randomUUID()}.tmp`;
    const tmpMetaPath = `${metaPath}.${randomUUID()}.tmp`;
    try {
      await writeFile(tmpDataPath, params.body, { mode: 0o600 });
      await writeFile(
        tmpMetaPath,
        JSON.stringify({ mimeType: params.mimeType }),
        { encoding: 'utf8', mode: 0o600 },
      );
      await rename(tmpDataPath, dataPath);
      await rename(tmpMetaPath, metaPath);
    } catch (error) {
      await rm(tmpDataPath, { force: true }).catch(() => undefined);
      await rm(tmpMetaPath, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  async getObject(key: string): Promise<StoredEvidenceObject | null> {
    const { dataPath, metaPath } = this.resolveObjectPaths(key);
    try {
      const [body, metaRaw] = await Promise.all([
        readFile(dataPath),
        readFile(metaPath, 'utf8'),
      ]);
      const parsed = JSON.parse(metaRaw) as { mimeType?: unknown };
      const mimeType =
        typeof parsed.mimeType === 'string' && parsed.mimeType.length > 0
          ? parsed.mimeType
          : 'application/octet-stream';
      return { body, mimeType };
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        (error as { code?: unknown }).code === 'ENOENT'
      ) {
        return null;
      }
      throw error;
    }
  }

  async deleteObject(key: string): Promise<void> {
    const { dataPath, metaPath } = this.resolveObjectPaths(key);
    await Promise.all([
      unlink(dataPath).catch(() => undefined),
      unlink(metaPath).catch(() => undefined),
    ]);
  }
}

/**
 * Fail-closed adapter used in production when Bunny Storage credentials are missing.
 */
@Injectable()
export class UnconfiguredPrivateEvidenceStorage implements PrivateEvidenceStorage {
  putObject(): Promise<void> {
    throwStorageUnavailable(
      'خدمة حفظ المستندات الخاصة غير مهيأة على الخادم حالياً.',
    );
  }

  getObject(): Promise<StoredEvidenceObject | null> {
    throwStorageUnavailable(
      'خدمة حفظ المستندات الخاصة غير مهيأة على الخادم حالياً.',
    );
  }

  deleteObject(): Promise<void> {
    throwStorageUnavailable(
      'خدمة حفظ المستندات الخاصة غير مهيأة على الخادم حالياً.',
    );
  }
}
