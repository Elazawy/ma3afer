import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { PoolConfig } from 'pg';
import type { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import {
  AUTH_CONFIG,
  resolveAuthConfig,
  type AuthConfig,
} from '../../src/auth/auth.config';
import { AUTH_CLOCK, type AuthClock } from '../../src/auth/clock';
import {
  GOOGLE_OAUTH_CLIENT,
  type GoogleOAuthClient,
} from '../../src/auth/google-oauth.client';
import {
  BUNNY_STORAGE_CLIENT,
  type BunnyStorageClient,
} from '../../src/bunny-storage/bunny-storage.client';
import {
  BUNNY_STREAM_CLIENT,
  type BunnyStreamClient,
} from '../../src/bunny-stream/bunny-stream.client';
import { EmailClient } from '../../src/notifications/email.client';
import { WhatsAppClient } from '../../src/phone-verification/whatsapp.client';
import { configureApp } from '../../src/configure-app';
import { BackgroundJobs } from '../../src/background-jobs';
import {
  DB_POOL_CONFIG,
  resolveDbPoolConfig,
} from '../../src/prisma/db-pool.config';
import {
  PRIVATE_EVIDENCE_STORAGE,
  type PrivateEvidenceStorage,
} from '../../src/storage/private-evidence-storage';
import { loadTestEnvironment, resolveTestDatabaseUrl } from './test-database';

export interface CreateTestAppOptions {
  poolConfig?: PoolConfig;
  env?: NodeJS.ProcessEnv;
  authConfig?: Partial<AuthConfig>;
  googleOAuthClient?: GoogleOAuthClient;
  clock?: AuthClock;
  whatsapp?: WhatsAppClient;
  email?: EmailClient;
  privateEvidenceStorage?: PrivateEvidenceStorage;
  bunnyStorageClient?: BunnyStorageClient;
  bunnyStreamClient?: BunnyStreamClient;
}

/**
 * Boots the NestJS application against a real test PostgreSQL database (or an
 * explicit poolConfig override) for HTTP integration tests.
 */
export async function createTestApp(
  options: CreateTestAppOptions = {},
): Promise<INestApplication<App>> {
  loadTestEnvironment();

  let poolConfig = options.poolConfig;
  if (!poolConfig) {
    const connectionString = resolveTestDatabaseUrl(process.env);
    poolConfig = resolveDbPoolConfig({
      ...process.env,
      DATABASE_URL: connectionString,
    });
  }

  let builder = Test.createTestingModule({
    imports: [AppModule],
  })
    // Tests run settlement explicitly at a controlled time.
    .overrideProvider(BackgroundJobs)
    .useValue({})
    .overrideProvider(DB_POOL_CONFIG)
    .useValue(poolConfig);

  if (options.authConfig) {
    const resolved = {
      ...resolveAuthConfig({ NODE_ENV: 'test', ...options.env }),
      ...options.authConfig,
    };
    builder = builder.overrideProvider(AUTH_CONFIG).useValue(resolved);
  }

  if (options.googleOAuthClient) {
    builder = builder
      .overrideProvider(GOOGLE_OAUTH_CLIENT)
      .useValue(options.googleOAuthClient);
  }

  if (options.email) {
    builder = builder.overrideProvider(EmailClient).useValue(options.email);
  }

  if (options.whatsapp) {
    builder = builder
      .overrideProvider(WhatsAppClient)
      .useValue(options.whatsapp);
  }

  if (options.clock) {
    builder = builder.overrideProvider(AUTH_CLOCK).useValue(options.clock);
  }

  if (options.privateEvidenceStorage) {
    builder = builder
      .overrideProvider(PRIVATE_EVIDENCE_STORAGE)
      .useValue(options.privateEvidenceStorage);
  }

  if (options.bunnyStorageClient) {
    builder = builder
      .overrideProvider(BUNNY_STORAGE_CLIENT)
      .useValue(options.bunnyStorageClient);
  }

  if (options.bunnyStreamClient) {
    builder = builder
      .overrideProvider(BUNNY_STREAM_CLIENT)
      .useValue(options.bunnyStreamClient);
  }

  const moduleFixture = await builder.compile();

  const app = moduleFixture.createNestApplication<INestApplication<App>>({
    rawBody: true,
  });
  configureApp(app, { env: options.env });
  await app.init();
  return app;
}

/**
 * Boots a test application for a single test callback and always closes it afterward.
 */
export async function withTestApp<T>(
  fn: (app: INestApplication<App>) => Promise<T>,
  options: CreateTestAppOptions = {},
): Promise<T> {
  const app = await createTestApp(options);
  try {
    return await fn(app);
  } finally {
    await app.close();
  }
}
