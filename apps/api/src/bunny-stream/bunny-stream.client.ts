import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  LECTURE_VIDEO_ERROR_CODES,
  type BunnyDirectUploadAuthorization,
} from '@ma3afer/shared';
import {
  BUNNY_STREAM_CONFIG,
  type BunnyStreamConfig,
} from './bunny-stream.config';

export type BunnyStreamProviderPhase =
  'UPLOADING' | 'PROCESSING' | 'FINISHED' | 'FAILED';

export interface BunnyStreamVideoSnapshot {
  readonly libraryId: string;
  readonly videoId: string;
  readonly phase: BunnyStreamProviderPhase;
  readonly transcodingComplete: boolean;
  readonly drmReady: boolean;
  readonly encodeProgress: number;
  readonly durationSeconds: number | null;
  readonly failureReason: string | null;
}

export interface BunnyStreamPlaybackAuthorization {
  readonly embedUrl: string;
  readonly expiresAt: string;
  readonly drmEnabled: boolean;
}

export interface BunnyStreamClient {
  createVideo(params: {
    title: string;
  }): Promise<{ libraryId: string; videoId: string }>;
  createDirectUploadAuthorization(params: {
    libraryId: string;
    videoId: string;
    expiresAt: Date;
  }): BunnyDirectUploadAuthorization;
  getVideoSnapshot(params: {
    libraryId: string;
    videoId: string;
  }): Promise<BunnyStreamVideoSnapshot | null>;
  createPlaybackAuthorization(params: {
    libraryId: string;
    videoId: string;
    expiresAt: Date;
  }): BunnyStreamPlaybackAuthorization;
  verifyWebhookSignature(params: {
    rawBody: Buffer;
    signatureHeader: string | undefined;
  }): boolean;
  deleteVideo(params: { libraryId: string; videoId: string }): Promise<void>;
}

export const BUNNY_STREAM_CLIENT = Symbol('BUNNY_STREAM_CLIENT');

const BUNNY_HTTP_TIMEOUT_MS = 15_000;
const BUNNY_VIDEO_ERROR_DEFAULT_AR =
  'تعذر إتمام معالجة الفيديو لدى مزوّد البث. يمكنك إعادة الرفع للمحاولة مجدداً.';

function throwProviderUnavailable(message: string): never {
  throw new ServiceUnavailableException({
    statusCode: 503,
    error: 'Service Unavailable',
    code: LECTURE_VIDEO_ERROR_CODES.VIDEO_PROVIDER_UNAVAILABLE,
    message,
  });
}

function normalizeHexSignature(headerValue: string | undefined): Buffer | null {
  if (!headerValue) {
    return null;
  }
  const normalized = headerValue
    .trim()
    .replace(/^sha256=/i, '')
    .toLowerCase();
  if (normalized.length !== 64 || !/^[0-9a-f]{64}$/.test(normalized)) {
    return null;
  }
  return Buffer.from(normalized, 'hex');
}

function clampEncodeProgress(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(raw)));
}

function parseDurationSeconds(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return null;
  }
  return Math.round(raw);
}

function hasEncodedResolution(raw: unknown): boolean {
  if (typeof raw !== 'string') {
    return false;
  }
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .some((entry) => entry.length > 0);
}

export interface BunnyRestVideoPayload {
  readonly status?: unknown;
  readonly encodeProgress?: unknown;
  readonly length?: unknown;
  readonly availableResolutions?: unknown;
  readonly drmReady?: unknown;
  readonly transcodingMessages?: unknown;
}

/**
 * Maps a Bunny Stream `GET /library/{libraryId}/videos/{videoId}` response
 * into normalized provider state, distinguishing Bunny REST `status` integers
 * (`0=Created, 1=Uploaded, 2=Processing, 3=Transcoding, 4=Finished, 5=Error, 6=UploadFailed, 7=JitSegmenting, 8=JitPlaylistsCreated`)
 * from Bunny Webhook status integers.
 */
export function mapBunnyRestVideoToSnapshot(
  libraryId: string,
  videoId: string,
  payload: BunnyRestVideoPayload,
): BunnyStreamVideoSnapshot {
  const statusCode =
    typeof payload.status === 'number' && Number.isInteger(payload.status)
      ? payload.status
      : -1;
  const encodeProgress = clampEncodeProgress(payload.encodeProgress);
  const durationSeconds = parseDurationSeconds(payload.length);

  if (statusCode === 0) {
    return {
      libraryId,
      videoId,
      phase: 'UPLOADING',
      transcodingComplete: false,
      drmReady: false,
      encodeProgress: 0,
      durationSeconds: null,
      failureReason: null,
    };
  }

  if (statusCode === 5 || statusCode === 6) {
    return {
      libraryId,
      videoId,
      phase: 'FAILED',
      transcodingComplete: false,
      drmReady: false,
      encodeProgress,
      durationSeconds: null,
      failureReason: BUNNY_VIDEO_ERROR_DEFAULT_AR,
    };
  }

  if (statusCode === 4) {
    const transcodingComplete =
      encodeProgress >= 100 &&
      hasEncodedResolution(payload.availableResolutions);
    const explicitDrmReady =
      typeof payload.drmReady === 'boolean' ? payload.drmReady : undefined;
    const drmReady = transcodingComplete && explicitDrmReady !== false;

    return {
      libraryId,
      videoId,
      phase: 'FINISHED',
      transcodingComplete,
      drmReady,
      encodeProgress: transcodingComplete ? 100 : encodeProgress,
      durationSeconds,
      failureReason: null,
    };
  }

  return {
    libraryId,
    videoId,
    phase: 'PROCESSING',
    transcodingComplete: false,
    drmReady: false,
    encodeProgress,
    durationSeconds,
    failureReason: null,
  };
}

@Injectable()
export class HttpBunnyStreamClient implements BunnyStreamClient {
  constructor(
    @Inject(BUNNY_STREAM_CONFIG) private readonly config: BunnyStreamConfig,
  ) {}

  private requireApiCredentials(): { libraryId: string; apiKey: string } {
    if (!this.config.libraryId || !this.config.apiKey) {
      throwProviderUnavailable(
        'خدمة رفع وبث الفيديو (Bunny Stream) غير مهيأة على الخادم حالياً.',
      );
    }
    return {
      libraryId: this.config.libraryId,
      apiKey: this.config.apiKey,
    };
  }

  private requireTokenAuthKey(): string {
    if (!this.config.tokenAuthKey) {
      throwProviderUnavailable(
        'مفتاح توثيق تشغيل الفيديو غير مهيأ على الخادم حالياً.',
      );
    }
    return this.config.tokenAuthKey;
  }

  async createVideo(params: {
    title: string;
  }): Promise<{ libraryId: string; videoId: string }> {
    const { libraryId, apiKey } = this.requireApiCredentials();
    const url = `${this.config.apiBaseUrl}/library/${encodeURIComponent(libraryId)}/videos`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          AccessKey: apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ title: params.title }),
        signal: AbortSignal.timeout(BUNNY_HTTP_TIMEOUT_MS),
      });
    } catch {
      throwProviderUnavailable(
        'تعذر الاتصال بخدمة Bunny Stream حالياً. يرجى المحاولة مرة أخرى.',
      );
    }

    if (!response.ok) {
      throwProviderUnavailable(
        'تعذر تهيئة سجل الفيديو لدى مزوّد البث حالياً. يرجى المحاولة مرة أخرى.',
      );
    }

    let payload: { guid?: unknown };
    try {
      payload = (await response.json()) as { guid?: unknown };
    } catch {
      throwProviderUnavailable(
        'استجابة مزوّد البث أثناء إنشاء الفيديو غير صالحة.',
      );
    }

    if (typeof payload.guid !== 'string' || payload.guid.trim().length === 0) {
      throwProviderUnavailable('لم يُرجع مزوّد البث معرّف الفيديو المطلوب.');
    }

    return {
      libraryId,
      videoId: payload.guid.trim(),
    };
  }

  createDirectUploadAuthorization(params: {
    libraryId: string;
    videoId: string;
    expiresAt: Date;
  }): BunnyDirectUploadAuthorization {
    const { apiKey } = this.requireApiCredentials();
    const authorizationExpire = Math.floor(params.expiresAt.getTime() / 1000);
    const stringToSign = `${params.libraryId}${apiKey}${authorizationExpire}${params.videoId}`;
    const authorizationSignature = createHash('sha256')
      .update(stringToSign, 'utf8')
      .digest('hex');

    return {
      provider: 'BUNNY_STREAM',
      protocol: 'TUS',
      endpoint: this.config.tusEndpoint,
      libraryId: params.libraryId,
      videoId: params.videoId,
      authorizationSignature,
      authorizationExpire,
      expiresAt: params.expiresAt.toISOString(),
    };
  }

  async getVideoSnapshot(params: {
    libraryId: string;
    videoId: string;
  }): Promise<BunnyStreamVideoSnapshot | null> {
    const { apiKey } = this.requireApiCredentials();
    const url = `${this.config.apiBaseUrl}/library/${encodeURIComponent(params.libraryId)}/videos/${encodeURIComponent(params.videoId)}`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          AccessKey: apiKey,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(BUNNY_HTTP_TIMEOUT_MS),
      });
    } catch {
      throwProviderUnavailable(
        'تعذر الاتصال بمزوّد البث للتحقق من حالة معالجة الفيديو.',
      );
    }

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throwProviderUnavailable('تعذر قراءة حالة الفيديو من مزوّد البث حالياً.');
    }

    let payload: BunnyRestVideoPayload;
    try {
      payload = (await response.json()) as BunnyRestVideoPayload;
    } catch {
      throwProviderUnavailable(
        'تعذر قراءة بيانات معالجة الفيديو من مزوّد البث.',
      );
    }

    return mapBunnyRestVideoToSnapshot(
      params.libraryId,
      params.videoId,
      payload,
    );
  }

  createPlaybackAuthorization(params: {
    libraryId: string;
    videoId: string;
    expiresAt: Date;
  }): BunnyStreamPlaybackAuthorization {
    const tokenAuthKey = this.requireTokenAuthKey();
    const expires = Math.floor(params.expiresAt.getTime() / 1000);
    const stringToHash = `${tokenAuthKey}${params.videoId}${expires}`;
    const token = createHash('sha256')
      .update(stringToHash, 'utf8')
      .digest('hex');

    const url = new URL(
      `${this.config.embedBaseUrl}/${encodeURIComponent(params.libraryId)}/${encodeURIComponent(params.videoId)}`,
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
    if (!this.config.webhookSecret) {
      return false;
    }
    const provided = normalizeHexSignature(params.signatureHeader);
    if (!provided) {
      return false;
    }

    const expected = createHmac('sha256', this.config.webhookSecret)
      .update(params.rawBody)
      .digest();

    if (provided.length !== expected.length) {
      return false;
    }

    return timingSafeEqual(provided, expected);
  }

  async deleteVideo(params: {
    libraryId: string;
    videoId: string;
  }): Promise<void> {
    if (!this.config.apiKey) {
      return;
    }
    const url = `${this.config.apiBaseUrl}/library/${encodeURIComponent(params.libraryId)}/videos/${encodeURIComponent(params.videoId)}`;
    await fetch(url, {
      method: 'DELETE',
      headers: {
        AccessKey: this.config.apiKey,
      },
      signal: AbortSignal.timeout(BUNNY_HTTP_TIMEOUT_MS),
    }).catch(() => undefined);
  }
}
