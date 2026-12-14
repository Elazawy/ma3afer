import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { BunnyDirectUploadAuthorization } from '@ma3afer/shared';
import type {
  BunnyStreamClient,
  BunnyStreamPlaybackAuthorization,
  BunnyStreamProviderPhase,
  BunnyStreamVideoSnapshot,
} from '../../src/bunny-stream/bunny-stream.client';

export interface FakeBunnyVideoRecord {
  libraryId: string;
  videoId: string;
  title: string;
  phase: BunnyStreamProviderPhase;
  transcodingComplete: boolean;
  drmReady: boolean;
  encodeProgress: number;
  durationSeconds: number | null;
  failureReason: string | null;
  uploadedBytes: number;
}

/**
 * In-memory fake Bunny Stream provider boundary for behavioral E2E tests.
 * Validates scoped TUS upload signatures, webhook HMAC-SHA256 signatures,
 * and Embed View Token Authentication without calling external Bunny APIs.
 */
export class FakeBunnyStreamClient implements BunnyStreamClient {
  readonly libraryId = '12345';
  readonly tusEndpoint = 'https://video.bunnycdn.test/tusupload';
  readonly embedBaseUrl = 'https://iframe.mediadelivery.test/embed';

  private readonly apiKey = 'fake-bunny-stream-api-key';
  private readonly tokenAuthKey = 'fake-bunny-token-auth-key';
  private readonly webhookSecret = 'fake-bunny-webhook-secret';

  private sequence = 0;
  readonly videos = new Map<string, FakeBunnyVideoRecord>();
  readonly deletedVideoIds: string[] = [];
  createVideoCallCount = 0;
  failNextCreateVideoError: Error | null = null;

  clear(): void {
    this.sequence = 0;
    this.videos.clear();
    this.deletedVideoIds.length = 0;
    this.createVideoCallCount = 0;
    this.failNextCreateVideoError = null;
  }

  createVideo(params: {
    title: string;
  }): Promise<{ libraryId: string; videoId: string }> {
    this.createVideoCallCount += 1;
    if (this.failNextCreateVideoError) {
      const error = this.failNextCreateVideoError;
      this.failNextCreateVideoError = null;
      return Promise.reject(error);
    }
    this.sequence += 1;
    const videoId = `00000000-0000-4000-8000-${String(this.sequence).padStart(12, '0')}`;
    this.videos.set(videoId, {
      libraryId: this.libraryId,
      videoId,
      title: params.title,
      phase: 'UPLOADING',
      transcodingComplete: false,
      drmReady: false,
      encodeProgress: 0,
      durationSeconds: null,
      failureReason: null,
      uploadedBytes: 0,
    });
    return Promise.resolve({
      libraryId: this.libraryId,
      videoId,
    });
  }

  createDirectUploadAuthorization(params: {
    libraryId: string;
    videoId: string;
    expiresAt: Date;
  }): BunnyDirectUploadAuthorization {
    const authorizationExpire = Math.floor(params.expiresAt.getTime() / 1000);
    const authorizationSignature = createHash('sha256')
      .update(
        `${params.libraryId}${this.apiKey}${authorizationExpire}${params.videoId}`,
        'utf8',
      )
      .digest('hex');

    return {
      provider: 'BUNNY_STREAM',
      protocol: 'TUS',
      endpoint: this.tusEndpoint,
      libraryId: params.libraryId,
      videoId: params.videoId,
      authorizationSignature,
      authorizationExpire,
      expiresAt: params.expiresAt.toISOString(),
    };
  }

  getVideoSnapshot(params: {
    libraryId: string;
    videoId: string;
  }): Promise<BunnyStreamVideoSnapshot | null> {
    const record = this.videos.get(params.videoId);
    if (!record || record.libraryId !== params.libraryId) {
      return Promise.resolve(null);
    }
    return Promise.resolve({
      libraryId: record.libraryId,
      videoId: record.videoId,
      phase: record.phase,
      transcodingComplete: record.transcodingComplete,
      drmReady: record.drmReady,
      encodeProgress: record.encodeProgress,
      durationSeconds: record.durationSeconds,
      failureReason: record.failureReason,
    });
  }

  createPlaybackAuthorization(params: {
    libraryId: string;
    videoId: string;
    expiresAt: Date;
  }): BunnyStreamPlaybackAuthorization {
    const expires = Math.floor(params.expiresAt.getTime() / 1000);
    const token = createHash('sha256')
      .update(`${this.tokenAuthKey}${params.videoId}${expires}`, 'utf8')
      .digest('hex');

    const url = new URL(
      `${this.embedBaseUrl}/${encodeURIComponent(params.libraryId)}/${encodeURIComponent(params.videoId)}`,
    );
    url.searchParams.set('token', token);
    url.searchParams.set('expires', String(expires));
    url.searchParams.set('autoplay', 'false');
    url.searchParams.set('preload', 'true');
    url.searchParams.set('responsive', 'true');

    return {
      embedUrl: url.toString(),
      expiresAt: params.expiresAt.toISOString(),
      drmEnabled: true,
    };
  }

  verifyWebhookSignature(params: {
    rawBody: Buffer;
    signatureHeader: string | undefined;
  }): boolean {
    if (!params.signatureHeader) {
      return false;
    }
    const hex = params.signatureHeader
      .trim()
      .replace(/^sha256=/i, '')
      .toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(hex)) {
      return false;
    }
    const provided = Buffer.from(hex, 'hex');
    const expected = createHmac('sha256', this.webhookSecret)
      .update(params.rawBody)
      .digest();
    return (
      provided.length === expected.length && timingSafeEqual(provided, expected)
    );
  }

  deleteVideo(params: { libraryId: string; videoId: string }): Promise<void> {
    const existing = this.videos.get(params.videoId);
    if (existing && existing.libraryId === params.libraryId) {
      this.videos.delete(params.videoId);
    }
    this.deletedVideoIds.push(params.videoId);
    return Promise.resolve();
  }

  signWebhookPayload(rawJson: string): string {
    return createHmac('sha256', this.webhookSecret)
      .update(rawJson, 'utf8')
      .digest('hex');
  }

  simulateBrowserTusUpload(
    auth: BunnyDirectUploadAuthorization,
    bytes: Buffer,
    now: Date,
  ): void {
    if (auth.endpoint !== this.tusEndpoint) {
      throw new Error(`Unexpected TUS endpoint: ${auth.endpoint}`);
    }
    const nowSeconds = Math.floor(now.getTime() / 1000);
    if (auth.authorizationExpire <= nowSeconds) {
      throw new Error('Expired TUS upload authorization');
    }
    const expectedSig = createHash('sha256')
      .update(
        `${auth.libraryId}${this.apiKey}${auth.authorizationExpire}${auth.videoId}`,
        'utf8',
      )
      .digest('hex');
    if (auth.authorizationSignature !== expectedSig) {
      throw new Error('Invalid TUS authorization signature');
    }
    const record = this.videos.get(auth.videoId);
    if (!record || record.libraryId !== auth.libraryId) {
      throw new Error(`Unknown Bunny video ${auth.videoId}`);
    }
    record.uploadedBytes = bytes.byteLength;
    if (record.phase === 'UPLOADING') {
      record.phase = 'PROCESSING';
    }
  }

  setVideoState(
    videoId: string,
    patch: Partial<
      Pick<
        FakeBunnyVideoRecord,
        | 'phase'
        | 'transcodingComplete'
        | 'drmReady'
        | 'encodeProgress'
        | 'durationSeconds'
        | 'failureReason'
      >
    >,
  ): void {
    const record = this.videos.get(videoId);
    if (!record) {
      throw new Error(`Fake Bunny video not found: ${videoId}`);
    }
    Object.assign(record, patch);
  }

  verifyPlaybackUrl(
    embedUrl: string,
    expectedVideoId: string,
    now: Date,
  ): boolean {
    let parsed: URL;
    try {
      parsed = new URL(embedUrl);
    } catch {
      return false;
    }
    const expectedPrefix = `${this.embedBaseUrl}/${this.libraryId}/${expectedVideoId}`;
    if (!embedUrl.startsWith(expectedPrefix)) {
      return false;
    }
    const token = parsed.searchParams.get('token');
    const expiresRaw = parsed.searchParams.get('expires');
    if (!token || !expiresRaw || !/^\d+$/.test(expiresRaw)) {
      return false;
    }
    const expires = Number.parseInt(expiresRaw, 10);
    if (expires <= Math.floor(now.getTime() / 1000)) {
      return false;
    }
    const expectedToken = createHash('sha256')
      .update(`${this.tokenAuthKey}${expectedVideoId}${expires}`, 'utf8')
      .digest('hex');
    return token === expectedToken;
  }
}
