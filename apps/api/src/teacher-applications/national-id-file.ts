import {
  BadRequestException,
  NotFoundException,
  PayloadTooLargeException,
  StreamableFile,
} from '@nestjs/common';
import {
  MAX_NATIONAL_ID_SIZE_BYTES,
  NATIONAL_ID_ALLOWED_MIME_TYPES,
  TEACHER_APPLICATION_ERROR_CODES,
  type NationalIdMimeType,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import type { PrivateEvidenceStorage } from '../storage/private-evidence-storage';

const MIME_TO_EXTENSION: Record<NationalIdMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PDF_MAGIC = Buffer.from('%PDF-', 'ascii');

/**
 * Parses a raw `Content-Type` header against the allowlist of National ID MIME types.
 */
export function parseNationalIdMimeType(
  rawContentType: string | undefined,
): NationalIdMimeType {
  const mime = rawContentType?.split(';')[0]?.trim().toLowerCase();
  if (
    !mime ||
    !(NATIONAL_ID_ALLOWED_MIME_TYPES as readonly string[]).includes(mime)
  ) {
    throw new BadRequestException({
      statusCode: 400,
      error: 'Bad Request',
      code: TEACHER_APPLICATION_ERROR_CODES.UNSUPPORTED_DOCUMENT_TYPE,
      message:
        'صيغة مستند البطاقة غير مدعومة. الصيغ المسموحة: JPG، PNG، WEBP، أو PDF.',
    });
  }
  return mime as NationalIdMimeType;
}

/**
 * Verifies that the leading magic bytes of a National ID upload match the claimed MIME type.
 */
export function detectMatchingMagicBytes(
  mimeType: NationalIdMimeType,
  buffer: Buffer,
): boolean {
  if (buffer.length === 0) {
    return false;
  }

  switch (mimeType) {
    case 'image/jpeg':
      return (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
      );
    case 'image/png':
      return (
        buffer.length >= PNG_MAGIC.length &&
        buffer.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)
      );
    case 'image/webp':
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'application/pdf':
      return (
        buffer.length >= PDF_MAGIC.length &&
        buffer.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC)
      );
  }
}

export function extensionForNationalIdMimeType(
  mimeType: NationalIdMimeType,
): string {
  return MIME_TO_EXTENSION[mimeType];
}

/**
 * Normalizes an optional client-supplied filename (supporting URL-encoded UTF-8
 * values in `X-File-Name`) to a single safe basename with a valid extension.
 */
export function sanitizeNationalIdFileName(
  rawHeader: string | undefined,
  mimeType: NationalIdMimeType,
): string {
  const fallbackExt = extensionForNationalIdMimeType(mimeType);
  if (!rawHeader) {
    return `national-id.${fallbackExt}`;
  }

  let decoded = rawHeader.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Use trimmed value if malformed percent-encoding was sent.
  }

  const base =
    decoded
      .replace(/[/\\]/g, '_')
      // eslint-disable-next-line no-control-regex
      .replace(/[\x00-\x1f\x7f"<>|:*?]/g, '')
      .trim() || `national-id.${fallbackExt}`;

  return base.slice(0, 120);
}

function createDocumentTooLargeError(): PayloadTooLargeException {
  return new PayloadTooLargeException({
    statusCode: 413,
    error: 'Payload Too Large',
    code: TEACHER_APPLICATION_ERROR_CODES.DOCUMENT_TOO_LARGE,
    message: 'حجم مستند الرقم القومي يتجاوز الحد الأقصى المسموح (5 ميجابايت).',
  });
}

/**
 * Reads a bounded raw binary request body (checking `Content-Length` upfront and
 * short-circuiting the stream if `maxBytes` is exceeded) without buffering
 * unbounded payloads into memory.
 */
export async function readBoundedBinaryBody(
  req: Request,
  maxBytes: number = MAX_NATIONAL_ID_SIZE_BYTES,
): Promise<Buffer> {
  const rawLength = req.headers['content-length'];
  if (typeof rawLength === 'string' && /^\d+$/.test(rawLength.trim())) {
    const declared = Number.parseInt(rawLength.trim(), 10);
    if (declared > maxBytes) {
      throw createDocumentTooLargeError();
    }
  }

  if (Buffer.isBuffer(req.body)) {
    if (req.body.length > maxBytes) {
      throw createDocumentTooLargeError();
    }
    return req.body;
  }

  if (req.readableEnded) {
    return Buffer.alloc(0);
  }

  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const fail = (err: Error) => {
      if (settled) {
        return;
      }
      settled = true;
      req.removeAllListeners('data');
      req.removeAllListeners('end');
      req.removeAllListeners('error');
      req.resume();
      reject(err);
    };

    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        fail(createDocumentTooLargeError());
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(Buffer.concat(chunks));
    });

    req.on('error', (error: Error) => {
      fail(error);
    });
  });
}

/**
 * Streams private National ID evidence bytes with strict non-cacheable and sandboxed headers.
 */
export function streamPrivateNationalIdResponse(
  res: Response,
  file: {
    body: Buffer;
    mimeType: NationalIdMimeType;
    fileName: string;
  },
): StreamableFile {
  const asciiSafeName =
    file.fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_') ||
    'national-id';
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${asciiSafeName}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
  );
  return new StreamableFile(file.body);
}

/**
 * Loads private National ID evidence bytes from storage for a persisted Teacher Application
 * or throws a standardized 404 when metadata or object bytes are absent.
 */
export async function readStoredNationalIdOrThrow(
  storage: PrivateEvidenceStorage,
  application: {
    nationalIdStorageKey: string | null;
    nationalIdFileName: string | null;
    nationalIdMimeType: string | null;
  },
): Promise<{
  body: Buffer;
  mimeType: NationalIdMimeType;
  fileName: string;
}> {
  if (
    !application.nationalIdStorageKey ||
    !application.nationalIdFileName ||
    !application.nationalIdMimeType
  ) {
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code: TEACHER_APPLICATION_ERROR_CODES.DOCUMENT_NOT_FOUND,
      message: 'لا يوجد مستند رقم قومي مرفق بهذا الطلب.',
    });
  }

  const stored = await storage.getObject(application.nationalIdStorageKey);
  if (!stored) {
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code: TEACHER_APPLICATION_ERROR_CODES.DOCUMENT_NOT_FOUND,
      message: 'تعذر العثور على مستند الرقم القومي المحفوظ.',
    });
  }

  return {
    body: stored.body,
    mimeType: application.nationalIdMimeType as NationalIdMimeType,
    fileName: application.nationalIdFileName,
  };
}
