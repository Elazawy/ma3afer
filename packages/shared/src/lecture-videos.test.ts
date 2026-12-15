import { describe, expect, it } from 'vitest';
import {
  CLIENT_UPLOAD_ID_ERROR_AR,
  DEFAULT_VIDEO_FAILURE_REASON_AR,
  LECTURE_ITEM_TITLE_ERROR_AR,
  LECTURE_ITEM_TYPES,
  LECTURE_VIDEO_ERROR_CODES,
  MAX_LECTURE_ITEM_TITLE_LENGTH,
  MAX_VIDEO_FAILURE_REASON_LENGTH,
  MAX_VIDEO_FILE_NAME_LENGTH,
  MAX_VIDEO_FILE_SIZE_BYTES,
  MIN_LECTURE_ITEM_TITLE_LENGTH,
  VIDEO_ALLOWED_MIME_TYPES,
  VIDEO_FILE_NAME_ERROR_AR,
  VIDEO_FILE_SIZE_ERROR_AR,
  VIDEO_MIME_TYPE_ERROR_AR,
  VIDEO_STATUSES,
  bunnyDirectUploadAuthorizationSchema,
  bunnyStreamWebhookPayloadSchema,
  bunnyStreamWebhookResponseSchema,
  courseLectureItemSchema,
  createLectureVideoItemInputSchema,
  lectureItemIdSchema,
  lectureVideoSchema,
  reorderLectureItemsInputSchema,
  reportLectureVideoUploadFailureInputSchema,
  retryLectureVideoUploadInputSchema,
  teacherVideoPlaybackResponseSchema,
} from './lecture-videos.js';

const LECTURE_ID = '90000000-0000-4000-8000-000000000001';
const ITEM_ID_1 = 'a0000000-0000-4000-8000-000000000001';
const ITEM_ID_2 = 'a0000000-0000-4000-8000-000000000002';
const VIDEO_ID_1 = 'b0000000-0000-4000-8000-000000000001';

const BASE_VIDEO = {
  id: VIDEO_ID_1,
  status: 'UPLOADING' as const,
  drmReady: false,
  encodeProgress: 0,
  durationSeconds: null,
  fileName: 'lecture-1.mp4',
  mimeType: 'video/mp4',
  fileSizeBytes: 12_345_678,
  failureReason: null,
  uploadedAt: null,
  readyAt: null,
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
};

describe('Lecture Video domain contracts & validation schemas', () => {
  it('exposes canonical constants and error codes', () => {
    expect(LECTURE_ITEM_TYPES).toEqual(['VIDEO', 'ATTACHMENT', 'QUIZ']);
    expect(VIDEO_STATUSES).toEqual([
      'UPLOADING',
      'PROCESSING',
      'READY',
      'FAILED',
    ]);
    expect(MIN_LECTURE_ITEM_TITLE_LENGTH).toBe(2);
    expect(MAX_LECTURE_ITEM_TITLE_LENGTH).toBe(160);
    expect(MAX_VIDEO_FILE_NAME_LENGTH).toBe(255);
    expect(MAX_VIDEO_FILE_SIZE_BYTES).toBe(5_368_709_120);
    expect(MAX_VIDEO_FAILURE_REASON_LENGTH).toBe(500);
    expect(VIDEO_ALLOWED_MIME_TYPES).toEqual([
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'video/x-matroska',
      'video/x-msvideo',
      'video/mpeg',
      'video/mp2t',
    ]);
    expect(LECTURE_VIDEO_ERROR_CODES).toEqual({
      LECTURE_ITEM_NOT_FOUND: 'LECTURE_ITEM_NOT_FOUND',
      VIDEO_NOT_READY: 'VIDEO_NOT_READY',
      VIDEO_RETRY_NOT_ALLOWED: 'VIDEO_RETRY_NOT_ALLOWED',
      VIDEO_PROVIDER_UNAVAILABLE: 'VIDEO_PROVIDER_UNAVAILABLE',
      INVALID_BUNNY_WEBHOOK_SIGNATURE: 'INVALID_BUNNY_WEBHOOK_SIGNATURE',
      UNSUPPORTED_VIDEO_MIME_TYPE: 'UNSUPPORTED_VIDEO_MIME_TYPE',
      VIDEO_FILE_TOO_LARGE: 'VIDEO_FILE_TOO_LARGE',
    });
    expect(DEFAULT_VIDEO_FAILURE_REASON_AR.length).toBeGreaterThan(0);
  });

  it('normalizes titles and validates video upload creation inputs', () => {
    expect(
      createLectureVideoItemInputSchema.parse({
        title: '  شرح   قانون   أوم  ',
        fileName: '  ohm-law.mp4  ',
        mimeType: 'video/mp4',
        fileSizeBytes: 5_000_000_000,
        clientUploadId: 'upload_client-1234',
      }),
    ).toEqual({
      title: 'شرح قانون أوم',
      fileName: 'ohm-law.mp4',
      mimeType: 'video/mp4',
      fileSizeBytes: 5_000_000_000,
      clientUploadId: 'upload_client-1234',
    });

    const badTitle = createLectureVideoItemInputSchema.safeParse({
      title: 'أ',
    });
    expect(badTitle.success).toBe(false);
    if (!badTitle.success) {
      expect(badTitle.error.issues[0]?.message).toBe(
        LECTURE_ITEM_TITLE_ERROR_AR,
      );
    }

    const badMime = createLectureVideoItemInputSchema.safeParse({
      title: 'فيديو الدرس',
      mimeType: 'application/pdf',
    });
    expect(badMime.success).toBe(false);
    if (!badMime.success) {
      expect(badMime.error.issues[0]?.message).toBe(VIDEO_MIME_TYPE_ERROR_AR);
    }

    const badSize = createLectureVideoItemInputSchema.safeParse({
      title: 'فيديو الدرس',
      fileSizeBytes: MAX_VIDEO_FILE_SIZE_BYTES + 1,
    });
    expect(badSize.success).toBe(false);
    if (!badSize.success) {
      expect(badSize.error.issues[0]?.message).toBe(VIDEO_FILE_SIZE_ERROR_AR);
    }

    const badFileName = createLectureVideoItemInputSchema.safeParse({
      title: 'فيديو الدرس',
      fileName: ' ',
    });
    expect(badFileName.success).toBe(false);
    if (!badFileName.success) {
      expect(badFileName.error.issues[0]?.message).toBe(
        VIDEO_FILE_NAME_ERROR_AR,
      );
    }

    const badClientId = createLectureVideoItemInputSchema.safeParse({
      title: 'فيديو الدرس',
      clientUploadId: 'bad id!',
    });
    expect(badClientId.success).toBe(false);
    if (!badClientId.success) {
      expect(badClientId.error.issues[0]?.message).toBe(
        CLIENT_UPLOAD_ID_ERROR_AR,
      );
    }
  });

  it('validates failure reporting, upload retry, and item reordering schemas', () => {
    expect(reportLectureVideoUploadFailureInputSchema.parse({})).toEqual({});
    expect(
      reportLectureVideoUploadFailureInputSchema.parse({
        reason: '  انقطع الاتصال أثناء الرفع  ',
      }),
    ).toEqual({ reason: 'انقطع الاتصال أثناء الرفع' });

    expect(
      reportLectureVideoUploadFailureInputSchema.safeParse({
        reason: 'x'.repeat(MAX_VIDEO_FAILURE_REASON_LENGTH + 1),
      }).success,
    ).toBe(false);

    expect(
      retryLectureVideoUploadInputSchema.parse({
        fileName: 'retry.webm',
        mimeType: 'video/webm',
        fileSizeBytes: 1024,
        clientUploadId: 'retry-upload-1234',
      }),
    ).toEqual({
      fileName: 'retry.webm',
      mimeType: 'video/webm',
      fileSizeBytes: 1024,
      clientUploadId: 'retry-upload-1234',
    });

    expect(lectureItemIdSchema.parse(ITEM_ID_1)).toBe(ITEM_ID_1);

    expect(
      reorderLectureItemsInputSchema.parse({
        itemIds: [ITEM_ID_2, ITEM_ID_1],
      }),
    ).toEqual({ itemIds: [ITEM_ID_2, ITEM_ID_1] });

    expect(
      reorderLectureItemsInputSchema.safeParse({ itemIds: [] }).success,
    ).toBe(false);
    expect(
      reorderLectureItemsInputSchema.safeParse({
        itemIds: [ITEM_ID_1, ITEM_ID_1],
      }).success,
    ).toBe(false);
  });

  it('enforces READY requires drmReady invariant on lectureVideoSchema', () => {
    expect(lectureVideoSchema.parse(BASE_VIDEO)).toEqual(BASE_VIDEO);
    expect(
      lectureVideoSchema.parse({
        ...BASE_VIDEO,
        status: 'READY',
        drmReady: true,
        encodeProgress: 100,
        durationSeconds: 420,
        uploadedAt: '2026-12-14T10:02:00.000Z',
        readyAt: '2026-12-14T10:05:00.000Z',
      }),
    ).toMatchObject({ status: 'READY', drmReady: true });

    expect(
      lectureVideoSchema.safeParse({
        ...BASE_VIDEO,
        status: 'READY',
        drmReady: false,
      }).success,
    ).toBe(false);

    expect(
      courseLectureItemSchema.parse({
        id: ITEM_ID_1,
        lectureId: LECTURE_ID,
        type: 'VIDEO',
        title: 'الجزء الأول',
        sortOrder: 1,
        video: BASE_VIDEO,
        attachment: null,
        quiz: null,
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:00:00.000Z',
      }),
    ).toMatchObject({ id: ITEM_ID_1, type: 'VIDEO' });
  });

  it('validates Bunny upload auth, playback response, and webhook contracts', () => {
    expect(
      bunnyDirectUploadAuthorizationSchema.parse({
        provider: 'BUNNY_STREAM',
        protocol: 'TUS',
        endpoint: 'https://video.bunnycdn.com/tusupload',
        libraryId: '12345',
        videoId: 'bunny-guid-1',
        authorizationSignature: 'abc123signature',
        authorizationExpire: 1797250000,
        expiresAt: '2026-12-14T11:00:00.000Z',
      }),
    ).toMatchObject({ provider: 'BUNNY_STREAM', protocol: 'TUS' });

    expect(
      teacherVideoPlaybackResponseSchema.parse({
        itemId: ITEM_ID_1,
        videoId: VIDEO_ID_1,
        provider: 'BUNNY_STREAM',
        embedUrl:
          'https://iframe.mediadelivery.net/embed/12345/bunny-guid-1?token=t&expires=1797250000',
        expiresAt: '2026-12-14T10:05:00.000Z',
        drmEnabled: true,
        durationSeconds: 300,
      }),
    ).toMatchObject({ provider: 'BUNNY_STREAM', drmEnabled: true });

    expect(
      bunnyStreamWebhookPayloadSchema.parse({
        VideoLibraryId: 12345,
        VideoGuid: '0a1b2c3d-4e5f-6789-abcd-ef0123456789',
        Status: 3,
        EventId: 'evt-1',
        Timestamp: '2026-12-14T10:05:00.000Z',
        IsLiveStreamWebhook: false,
      }),
    ).toMatchObject({ VideoLibraryId: 12345, Status: 3 });

    expect(
      bunnyStreamWebhookResponseSchema.parse({
        received: true,
        applied: true,
        status: 'READY',
      }),
    ).toEqual({
      received: true,
      applied: true,
      status: 'READY',
    });
  });
});
