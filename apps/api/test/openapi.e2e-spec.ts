import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp } from './helpers/create-test-app';

describe('OpenAPI HTTP endpoint (e2e)', () => {
  let app: INestApplication<App>;

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  it('GET /openapi.json serves valid OpenAPI 3 JSON covering /health', async () => {
    app = await createTestApp();

    const response = await request(app.getHttpServer())
      .get('/openapi.json')
      .expect(200);

    expect(response.body).toMatchObject({
      openapi: expect.stringMatching(/^3\.0\./) as unknown,
      info: { title: 'Ma3afer API' },
      paths: {
        '/health': {
          get: {
            operationId: 'getHealth',
          },
        },
      },
    });
  });
});
