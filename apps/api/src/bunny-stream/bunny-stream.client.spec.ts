import { ServiceUnavailableException } from '@nestjs/common';
import {
  HttpBunnyStreamClient,
  mapBunnyRestVideoToSnapshot,
} from './bunny-stream.client';
import type { BunnyStreamConfig } from './bunny-stream.config';

const BASE_CONFIG: BunnyStreamConfig = {
  libraryId: '12345',
  apiKey: 'api-secret-key',
  tokenAuthKey: 'token-secret-key',
  webhookSecret: 'webhook-secret-key',
  apiBaseUrl: 'https://video.bunnycdn.com',
  tusEndpoint: 'https://video.bunnycdn.com/tusupload',
  embedBaseUrl: 'https://iframe.mediadelivery.net/embed',
  uploadTtlSeconds: 3600,
  playbackTtlSeconds: 300,
};

describe('HttpBunnyStreamClient', () => {
  it('computes Bunny Stream TUS SHA-256 upload authorization without exposing apiKey', () => {
    const client = new HttpBunnyStreamClient(BASE_CONFIG);
    const auth = client.createDirectUploadAuthorization({
      libraryId: '12345',
      videoId: 'video-guid-1',
      expiresAt: new Date(1797250000 * 1000),
    });

    expect(auth).toEqual({
      provider: 'BUNNY_STREAM',
      protocol: 'TUS',
      endpoint: 'https://video.bunnycdn.com/tusupload',
      libraryId: '12345',
      videoId: 'video-guid-1',
      authorizationSignature:
        '31283bd7728392a984e71ba3766ca4996ab8c2b25dac909ae1e662189bbc0b2a',
      authorizationExpire: 1797250000,
      expiresAt: new Date(1797250000 * 1000).toISOString(),
    });
    expect(JSON.stringify(auth)).not.toContain('api-secret-key');
  });

  it('computes Bunny Stream Embed View Token Authentication URL without exposing tokenAuthKey', () => {
    const client = new HttpBunnyStreamClient(BASE_CONFIG);
    const playback = client.createPlaybackAuthorization({
      libraryId: '12345',
      videoId: 'video-guid-1',
      expiresAt: new Date(1797250000 * 1000),
    });

    expect(playback).toEqual({
      embedUrl:
        'https://iframe.mediadelivery.net/embed/12345/video-guid-1?token=83b754d4b8c4903baf86dfa0e7b3142e873dbd96737df24a3bb7de59bec02e08&expires=1797250000&autoplay=false&preload=true&responsive=true',
      expiresAt: new Date(1797250000 * 1000).toISOString(),
      drmEnabled: true,
    });
    expect(JSON.stringify(playback)).not.toContain('token-secret-key');
  });

  it('verifies Bunny Stream webhook HMAC-SHA256 signatures timing-safely', () => {
    const client = new HttpBunnyStreamClient(BASE_CONFIG);
    const rawBody = Buffer.from(
      '{"VideoLibraryId":12345,"VideoGuid":"video-guid-1","Status":3}',
      'utf8',
    );
    const validHex =
      '435f168d9cc1009b582cb318ad38676cdda235993b24379a653d0c05214510d6';

    expect(
      client.verifyWebhookSignature({
        rawBody,
        signatureHeader: validHex,
      }),
    ).toBe(true);
    expect(
      client.verifyWebhookSignature({
        rawBody,
        signatureHeader: `sha256=${validHex.toUpperCase()}`,
      }),
    ).toBe(true);
    expect(
      client.verifyWebhookSignature({
        rawBody,
        signatureHeader: validHex.replace(/^4/, '5'),
      }),
    ).toBe(false);
    expect(
      client.verifyWebhookSignature({
        rawBody,
        signatureHeader: undefined,
      }),
    ).toBe(false);
  });

  it('fails closed with ServiceUnavailableException when provider secrets are unconfigured', async () => {
    const unconfigured = new HttpBunnyStreamClient({
      ...BASE_CONFIG,
      libraryId: undefined,
      apiKey: undefined,
      tokenAuthKey: undefined,
      webhookSecret: undefined,
    });

    await expect(
      unconfigured.createVideo({ title: 'المحاضرة الأولى' }),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(() =>
      unconfigured.createPlaybackAuthorization({
        libraryId: '12345',
        videoId: 'video-guid-1',
        expiresAt: new Date(1797250000 * 1000),
      }),
    ).toThrow(ServiceUnavailableException);
    expect(
      unconfigured.verifyWebhookSignature({
        rawBody: Buffer.from('{}'),
        signatureHeader: 'deadbeef',
      }),
    ).toBe(false);
  });

  it('maps Bunny Stream REST video payloads accurately including DRM readiness gating', () => {
    expect(
      mapBunnyRestVideoToSnapshot('12345', 'v-1', {
        status: 0,
        encodeProgress: 0,
        length: 0,
        availableResolutions: null,
      }),
    ).toEqual({
      libraryId: '12345',
      videoId: 'v-1',
      phase: 'UPLOADING',
      transcodingComplete: false,
      drmReady: false,
      encodeProgress: 0,
      durationSeconds: null,
      failureReason: null,
    });

    expect(
      mapBunnyRestVideoToSnapshot('12345', 'v-1', {
        status: 3,
        encodeProgress: 65,
        length: 0,
        availableResolutions: '360p',
      }),
    ).toEqual({
      libraryId: '12345',
      videoId: 'v-1',
      phase: 'PROCESSING',
      transcodingComplete: false,
      drmReady: false,
      encodeProgress: 65,
      durationSeconds: null,
      failureReason: null,
    });

    expect(
      mapBunnyRestVideoToSnapshot('12345', 'v-1', {
        status: 4,
        encodeProgress: 100,
        length: 420,
        availableResolutions: '360p,720p,1080p',
      }),
    ).toEqual({
      libraryId: '12345',
      videoId: 'v-1',
      phase: 'FINISHED',
      transcodingComplete: true,
      drmReady: true,
      encodeProgress: 100,
      durationSeconds: 420,
      failureReason: null,
    });

    expect(
      mapBunnyRestVideoToSnapshot('12345', 'v-1', {
        status: 4,
        encodeProgress: 100,
        length: 420,
        availableResolutions: null,
      }),
    ).toMatchObject({
      phase: 'FINISHED',
      transcodingComplete: false,
      drmReady: false,
    });

    expect(
      mapBunnyRestVideoToSnapshot('12345', 'v-1', {
        status: 5,
        encodeProgress: 20,
        length: 0,
        availableResolutions: null,
      }),
    ).toMatchObject({
      phase: 'FAILED',
      transcodingComplete: false,
      drmReady: false,
    });
  });
});
