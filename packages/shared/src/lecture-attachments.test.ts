import { describe, expect, it } from 'vitest';
import {
  ATTACHMENT_ALLOWED_MIME_TYPES,
  ATTACHMENT_FILE_NAME_ERROR_AR,
  ATTACHMENT_FILE_SIZE_ERROR_AR,
  ATTACHMENT_MIME_TYPE_ERROR_AR,
  ATTACHMENT_STATUSES,
  LECTURE_ATTACHMENT_ERROR_CODES,
  MAX_ATTACHMENT_FILE_NAME_LENGTH,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
  bunnyStorageDirectUploadAuthorizationSchema,
  createLectureAttachmentItemInputSchema,
  lectureAttachmentSchema,
  attachmentUploadAttemptInputSchema,
  retryLectureAttachmentUploadInputSchema,
  teacherAttachmentAccessResponseSchema,
} from './lecture-attachments.js';
import {
  CLIENT_UPLOAD_ID_ERROR_AR,
  LECTURE_ITEM_TITLE_ERROR_AR,
} from './lecture-item-common.js';
import { courseLectureItemSchema } from './lecture-videos.js';

const checksumSha256 = '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=';
const LECTURE_ID = '90000000-0000-4000-8000-000000000001';
const ITEM_ID_1 = 'a0000000-0000-4000-8000-000000000011';
const ATTACHMENT_ID_1 = 'c0000000-0000-4000-8000-000000000001';

const BASE_ATTACHMENT = {
  id: ATTACHMENT_ID_1,
  status: 'UPLOADING' as const,
  fileName: 'ohm-law-summary.pdf',
  mimeType: 'application/pdf' as const,
  fileSizeBytes: 2_500_000,
  failureCode: null,
  uploadedAt: null,
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
};

describe('Lecture Attachment domain contracts & validation schemas', () => {
  it('exposes canonical constants and error codes', () => {
    expect(ATTACHMENT_STATUSES).toEqual(['UPLOADING', 'READY', 'FAILED']);
    expect(ATTACHMENT_ALLOWED_MIME_TYPES).toEqual(['application/pdf']);
    expect(MAX_ATTACHMENT_FILE_NAME_LENGTH).toBe(255);
    expect(MAX_ATTACHMENT_FILE_SIZE_BYTES).toBe(52_428_800);
    expect(LECTURE_ATTACHMENT_ERROR_CODES).toEqual({
      ATTACHMENT_NOT_READY: 'ATTACHMENT_NOT_READY',
      ATTACHMENT_UPLOAD_INCOMPLETE: 'ATTACHMENT_UPLOAD_INCOMPLETE',
      ATTACHMENT_RETRY_NOT_ALLOWED: 'ATTACHMENT_RETRY_NOT_ALLOWED',
      ATTACHMENT_STORAGE_UNAVAILABLE: 'ATTACHMENT_STORAGE_UNAVAILABLE',
      ATTACHMENT_INVALID_UPLOADED_FILE: 'ATTACHMENT_INVALID_UPLOADED_FILE',
      UNSUPPORTED_ATTACHMENT_MIME_TYPE: 'UNSUPPORTED_ATTACHMENT_MIME_TYPE',
      ATTACHMENT_FILE_TOO_LARGE: 'ATTACHMENT_FILE_TOO_LARGE',
    });
  });

  it('normalizes titles and validates PDF attachment creation inputs', () => {
    expect(
      createLectureAttachmentItemInputSchema.parse({
        title: '  ملخص   قانون   أوم  ',
        fileName: '  ohm-law.pdf  ',
        mimeType: 'application/pdf',
        fileSizeBytes: MAX_ATTACHMENT_FILE_SIZE_BYTES,
        checksumSha256,
        clientUploadId: 'pdf_upload-1234',
      }),
    ).toEqual({
      title: 'ملخص قانون أوم',
      fileName: 'ohm-law.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: MAX_ATTACHMENT_FILE_SIZE_BYTES,
      checksumSha256,
      clientUploadId: 'pdf_upload-1234',
    });

    const badTitle = createLectureAttachmentItemInputSchema.safeParse({
      checksumSha256,
      title: 'م',
      fileName: 'notes.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 1024,
    });
    expect(badTitle.success).toBe(false);
    if (!badTitle.success) {
      expect(badTitle.error.issues[0]?.message).toBe(
        LECTURE_ITEM_TITLE_ERROR_AR,
      );
    }

    const badMime = createLectureAttachmentItemInputSchema.safeParse({
      checksumSha256,
      title: 'ملخص الدرس',
      fileName: 'notes.png',
      mimeType: 'image/png',
      fileSizeBytes: 1024,
    });
    expect(badMime.success).toBe(false);
    if (!badMime.success) {
      expect(badMime.error.issues[0]?.message).toBe(
        ATTACHMENT_MIME_TYPE_ERROR_AR,
      );
    }

    const badSize = createLectureAttachmentItemInputSchema.safeParse({
      checksumSha256,
      title: 'ملخص الدرس',
      fileName: 'notes.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: MAX_ATTACHMENT_FILE_SIZE_BYTES + 1,
    });
    expect(badSize.success).toBe(false);
    if (!badSize.success) {
      expect(badSize.error.issues[0]?.message).toBe(
        ATTACHMENT_FILE_SIZE_ERROR_AR,
      );
    }

    const badFileName = createLectureAttachmentItemInputSchema.safeParse({
      checksumSha256,
      title: 'ملخص الدرس',
      fileName: ' ',
      mimeType: 'application/pdf',
      fileSizeBytes: 1024,
    });
    expect(badFileName.success).toBe(false);
    if (!badFileName.success) {
      expect(badFileName.error.issues[0]?.message).toBe(
        ATTACHMENT_FILE_NAME_ERROR_AR,
      );
    }

    const badClientId = createLectureAttachmentItemInputSchema.safeParse({
      title: 'ملخص الدرس',
      fileName: 'notes.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 1024,
      checksumSha256,
      clientUploadId: 'bad id!',
    });
    expect(badClientId.success).toBe(false);
    if (!badClientId.success) {
      expect(badClientId.error.issues[0]?.message).toBe(
        CLIENT_UPLOAD_ID_ERROR_AR,
      );
    }
  });

  it('validates failure reporting and retry schemas', () => {
    expect(attachmentUploadAttemptInputSchema.safeParse({}).success).toBe(
      false,
    );
    expect(
      attachmentUploadAttemptInputSchema.safeParse({ attemptId: 'invalid' })
        .success,
    ).toBe(false);
    expect(
      attachmentUploadAttemptInputSchema.parse({ attemptId: ITEM_ID_1 }),
    ).toEqual({ attemptId: ITEM_ID_1 });
    const file = {
      fileName: 'retry.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 2048,
    };
    for (const digest of [
      undefined,
      'bad',
      'A'.repeat(43) + '!',
      'B'.repeat(43) + '=',
    ]) {
      expect(
        retryLectureAttachmentUploadInputSchema.safeParse({
          ...file,
          checksumSha256: digest,
        }).success,
      ).toBe(false);
      expect(
        createLectureAttachmentItemInputSchema.safeParse({
          ...file,
          title: 'notes',
          checksumSha256: digest,
        }).success,
      ).toBe(false);
    }
    expect(
      retryLectureAttachmentUploadInputSchema.parse({
        fileName: 'retry.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 2048,
        checksumSha256,
        clientUploadId: 'retry-pdf-1234',
      }),
    ).toEqual({
      fileName: 'retry.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 2048,
      checksumSha256,
      clientUploadId: 'retry-pdf-1234',
    });
  });

  it('enforces READY requires uploadedAt invariant and item type discrimination', () => {
    expect(lectureAttachmentSchema.parse(BASE_ATTACHMENT)).toEqual(
      BASE_ATTACHMENT,
    );

    const readyAttachment = {
      ...BASE_ATTACHMENT,
      status: 'READY' as const,
      uploadedAt: '2026-12-14T10:02:00.000Z',
    };
    expect(lectureAttachmentSchema.parse(readyAttachment)).toMatchObject({
      status: 'READY',
      uploadedAt: '2026-12-14T10:02:00.000Z',
    });

    expect(
      lectureAttachmentSchema.safeParse({
        ...BASE_ATTACHMENT,
        status: 'READY',
        uploadedAt: null,
      }).success,
    ).toBe(false);

    expect(
      courseLectureItemSchema.parse({
        id: ITEM_ID_1,
        lectureId: LECTURE_ID,
        type: 'ATTACHMENT',
        title: 'ملزمة الفصل الأول',
        sortOrder: 1,
        video: null,
        attachment: readyAttachment,
        quiz: null,
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:02:00.000Z',
      }),
    ).toMatchObject({ id: ITEM_ID_1, type: 'ATTACHMENT' });

    // ATTACHMENT item cannot omit attachment payload
    expect(
      courseLectureItemSchema.safeParse({
        id: ITEM_ID_1,
        lectureId: LECTURE_ID,
        type: 'ATTACHMENT',
        title: 'ملزمة الفصل الأول',
        sortOrder: 1,
        video: null,
        attachment: null,
        quiz: null,
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:02:00.000Z',
      }).success,
    ).toBe(false);
  });

  it('validates Bunny Storage upload auth and signed attachment access contracts', () => {
    expect(
      bunnyStorageDirectUploadAuthorizationSchema.parse({
        provider: 'BUNNY_STORAGE',
        method: 'PUT',
        uploadUrl:
          'https://de-s3.storage.bunnycdn.com/ma3afer-zone/courses/1/lectures/2/attachments/file.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256',
        headers: {
          'Content-Type': 'application/pdf',
        },
        maxSizeBytes: MAX_ATTACHMENT_FILE_SIZE_BYTES,
        expiresAt: '2026-12-14T10:15:00.000Z',
      }),
    ).toMatchObject({ provider: 'BUNNY_STORAGE', method: 'PUT' });

    expect(
      teacherAttachmentAccessResponseSchema.parse({
        itemId: ITEM_ID_1,
        attachmentId: ATTACHMENT_ID_1,
        provider: 'BUNNY_STORAGE',
        url: 'https://cdn.mo3afer.com/courses/1/lectures/2/attachments/file.pdf?token=HS256-abc&expires=1797250000',
        expiresAt: '2026-12-14T10:05:00.000Z',
        fileName: 'ohm-law-summary.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 2_500_000,
      }),
    ).toMatchObject({ provider: 'BUNNY_STORAGE', mimeType: 'application/pdf' });
  });
});
