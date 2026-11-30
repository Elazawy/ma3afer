import request from 'supertest';
import { withTestApp } from './helpers/create-test-app';

describe('OpenAPI HTTP endpoint (e2e)', () => {
  it('GET /openapi.json serves valid OpenAPI 3 JSON covering /health in non-production', async () => {
    await withTestApp(async (app) => {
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

  it('returns 404 for /openapi.json and /docs in production unless explicitly enabled', async () => {
    await withTestApp(
      async (app) => {
        await request(app.getHttpServer()).get('/openapi.json').expect(404);
        await request(app.getHttpServer()).get('/docs').expect(404);
      },
      { env: { NODE_ENV: 'production' } },
    );
  });
});
