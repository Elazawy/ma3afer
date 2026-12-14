import { resolveBunnyStorageConfig } from './bunny-storage.config';

describe('resolveBunnyStorageConfig', () => {
  it('resolves safe defaults when Bunny Storage credentials are omitted', () => {
    const config = resolveBunnyStorageConfig({});

    expect(config).toEqual({
      storageZone: undefined,
      storageAccessKey: undefined,
      storageRegion: 'de',
      s3Endpoint: 'https://de-s3.storage.bunnycdn.com',
      cdnBaseUrl: undefined,
      cdnTokenAuthKey: undefined,
      uploadTtlSeconds: 900,
      accessTtlSeconds: 300,
    });
  });

  it('normalizes trailing slashes on URL overrides and trims credentials', () => {
    const config = resolveBunnyStorageConfig({
      NODE_ENV: 'production',
      BUNNY_ATTACHMENTS_STORAGE_ZONE: ' ma3afer-attachments ',
      BUNNY_ATTACHMENTS_STORAGE_ACCESS_KEY: ' rw-storage-key ',
      BUNNY_ATTACHMENTS_STORAGE_REGION: ' NY ',
      BUNNY_ATTACHMENTS_S3_ENDPOINT: 'https://ny-s3.storage.bunnycdn.com///',
      BUNNY_ATTACHMENTS_CDN_BASE_URL: 'https://attachments.mo3afer.com///',
      BUNNY_ATTACHMENTS_CDN_TOKEN_AUTH_KEY: ' cdn-token-key ',
      BUNNY_ATTACHMENTS_UPLOAD_TTL_SECONDS: '1800',
      BUNNY_ATTACHMENTS_ACCESS_TTL_SECONDS: '600',
    });

    expect(config).toEqual({
      storageZone: 'ma3afer-attachments',
      storageAccessKey: 'rw-storage-key',
      storageRegion: 'ny',
      s3Endpoint: 'https://ny-s3.storage.bunnycdn.com',
      cdnBaseUrl: 'https://attachments.mo3afer.com',
      cdnTokenAuthKey: 'cdn-token-key',
      uploadTtlSeconds: 1800,
      accessTtlSeconds: 600,
    });
  });

  it('derives regional S3 endpoint from BUNNY_ATTACHMENTS_STORAGE_REGION when S3 endpoint override is unset', () => {
    const config = resolveBunnyStorageConfig({
      BUNNY_ATTACHMENTS_STORAGE_REGION: 'sg',
    });

    expect(config.storageRegion).toBe('sg');
    expect(config.s3Endpoint).toBe('https://sg-s3.storage.bunnycdn.com');
  });

  it.each(['?a=1', '#anchor'])('rejects a CDN base with %s', (suffix) => {
    expect(() =>
      resolveBunnyStorageConfig({
        BUNNY_ATTACHMENTS_CDN_BASE_URL:
          'https://cdn.example.com/files' + suffix,
      }),
    ).toThrow(/BUNNY_ATTACHMENTS_CDN_BASE_URL/);
  });

  it('rejects invalid regions, out-of-bounds TTLs, and invalid URLs', () => {
    expect(() =>
      resolveBunnyStorageConfig({
        BUNNY_ATTACHMENTS_STORAGE_REGION: 'bad/region',
      }),
    ).toThrow(/BUNNY_ATTACHMENTS_STORAGE_REGION/);

    expect(() =>
      resolveBunnyStorageConfig({
        BUNNY_ATTACHMENTS_UPLOAD_TTL_SECONDS: '30',
      }),
    ).toThrow(/BUNNY_ATTACHMENTS_UPLOAD_TTL_SECONDS/);

    expect(() =>
      resolveBunnyStorageConfig({
        BUNNY_ATTACHMENTS_ACCESS_TTL_SECONDS: '9999',
      }),
    ).toThrow(/BUNNY_ATTACHMENTS_ACCESS_TTL_SECONDS/);

    expect(() =>
      resolveBunnyStorageConfig({
        BUNNY_ATTACHMENTS_S3_ENDPOINT: 'not-a-url',
      }),
    ).toThrow(/BUNNY_ATTACHMENTS_S3_ENDPOINT/);

    expect(() =>
      resolveBunnyStorageConfig({
        BUNNY_ATTACHMENTS_CDN_BASE_URL: 'ftp://cdn.mo3afer.com',
      }),
    ).toThrow(/BUNNY_ATTACHMENTS_CDN_BASE_URL/);
  });
});
