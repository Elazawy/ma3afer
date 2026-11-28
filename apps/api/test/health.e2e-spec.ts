import { INestApplication } from '@nestjs/common';
import { healthResponseSchema } from '@ma3afer/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp } from './helpers/create-test-app';

describe('Health endpoint (e2e)', () => {
  let app: INestApplication<App>;

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  it('GET /health returns 200 and healthy status when PostgreSQL is reachable', async () => {
    app = await createTestApp();

    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    const parsed = healthResponseSchema.parse(response.body);
    expect(parsed.status).toBe('ok');
    expect(parsed.database).toBe('up');
  });

  it('GET /health returns 503 and degraded status when PostgreSQL check fails', async () => {
    app = await createTestApp({
      poolConfig: {
        connectionString: 'postgresql://127.0.0.1:1/unreachable',
        max: 1,
        connectionTimeoutMillis: 300,
        idleTimeoutMillis: 1000,
        allowExitOnIdle: true,
      },
    });

    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(503);

    const parsed = healthResponseSchema.parse(response.body);
    expect(parsed.status).toBe('degraded');
    expect(parsed.database).toBe('down');
  });
});
