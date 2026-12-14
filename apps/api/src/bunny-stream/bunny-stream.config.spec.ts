import { resolveBunnyStreamConfig } from './bunny-stream.config';

describe('resolveBunnyStreamConfig', () => {
  it('resolves safe defaults when Bunny Stream credentials are omitted', () => {
    const config = resolveBunnyStreamConfig({});

    expect(config).toEqual({
      libraryId: undefined,
      apiKey: undefined,
      tokenAuthKey: undefined,
      webhookSecret: undefined,
      apiBaseUrl: 'https://video.bunnycdn.com',
      tusEndpoint: 'https://video.bunnycdn.com/tusupload',
      embedBaseUrl: 'https://iframe.mediadelivery.net/embed',
      uploadTtlSeconds: 3600,
      playbackTtlSeconds: 300,
    });
  });

  it('normalizes trailing slashes on URL overrides and trims credentials', () => {
    const config = resolveBunnyStreamConfig({
      NODE_ENV: 'production',
      BUNNY_STREAM_LIBRARY_ID: ' 998877 ',
      BUNNY_STREAM_API_KEY: ' stream-key ',
      BUNNY_STREAM_TOKEN_AUTH_KEY: ' token-key ',
      BUNNY_STREAM_WEBHOOK_SECRET: ' webhook-key ',
      BUNNY_STREAM_API_BASE_URL: 'https://video.bunnycdn.com///',
      BUNNY_STREAM_TUS_ENDPOINT: 'https://video.bunnycdn.com/tusupload',
      BUNNY_STREAM_EMBED_BASE_URL: 'https://iframe.mediadelivery.net/embed/',
      BUNNY_STREAM_UPLOAD_TTL_SECONDS: '7200',
      BUNNY_STREAM_PLAYBACK_TTL_SECONDS: '600',
    });

    expect(config).toEqual({
      libraryId: '998877',
      apiKey: 'stream-key',
      tokenAuthKey: 'token-key',
      webhookSecret: 'webhook-key',
      apiBaseUrl: 'https://video.bunnycdn.com',
      tusEndpoint: 'https://video.bunnycdn.com/tusupload',
      embedBaseUrl: 'https://iframe.mediadelivery.net/embed',
      uploadTtlSeconds: 7200,
      playbackTtlSeconds: 600,
    });
  });

  it('rejects out-of-bounds TTLs and invalid URLs', () => {
    expect(() =>
      resolveBunnyStreamConfig({ BUNNY_STREAM_UPLOAD_TTL_SECONDS: '30' }),
    ).toThrow(/BUNNY_STREAM_UPLOAD_TTL_SECONDS/);

    expect(() =>
      resolveBunnyStreamConfig({ BUNNY_STREAM_PLAYBACK_TTL_SECONDS: '9999' }),
    ).toThrow(/BUNNY_STREAM_PLAYBACK_TTL_SECONDS/);

    expect(() =>
      resolveBunnyStreamConfig({ BUNNY_STREAM_API_BASE_URL: 'not-a-url' }),
    ).toThrow(/BUNNY_STREAM_API_BASE_URL/);
  });
});
