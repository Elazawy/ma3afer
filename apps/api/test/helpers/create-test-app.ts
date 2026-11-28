import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { config as loadDotenv } from 'dotenv';
import type { PoolConfig } from 'pg';
import type { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { setupOpenApi } from '../../src/openapi/build-openapi-document';
import {
  DB_POOL_CONFIG,
  resolveDbPoolConfig,
} from '../../src/prisma/db-pool.config';

const apiRoot = resolve(__dirname, '..', '..');

function loadTestEnvironment(): void {
  for (const filename of ['.env.test.local', '.env']) {
    const filePath = resolve(apiRoot, filename);
    if (existsSync(filePath)) {
      loadDotenv({ path: filePath, quiet: true });
    }
  }
}

export interface CreateTestAppOptions {
  poolConfig?: PoolConfig;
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
    const connectionString =
      process.env.TEST_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim();
    if (!connectionString) {
      throw new Error(
        'TEST_DATABASE_URL (or DATABASE_URL) must be set to run API integration tests.',
      );
    }
    poolConfig = resolveDbPoolConfig({
      ...process.env,
      DATABASE_URL: connectionString,
    });
  }

  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(DB_POOL_CONFIG)
    .useValue(poolConfig)
    .compile();

  const app = moduleFixture.createNestApplication<INestApplication<App>>();
  setupOpenApi(app);
  await app.init();
  return app;
}
