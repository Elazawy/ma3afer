import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { DB_POOL_CONFIG } from '../prisma/db-pool.config';
import {
  buildOpenApiDocument,
  serializeOpenApiDocument,
} from './build-openapi-document';

describe('OpenAPI 3 document generation', () => {
  it('builds a valid OpenAPI 3 specification covering /health and serializes deterministically', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DB_POOL_CONFIG)
      .useValue({
        connectionString: 'postgresql://openapi:openapi@127.0.0.1:5432/openapi',
        max: 1,
        idleTimeoutMillis: 1000,
        connectionTimeoutMillis: 500,
        allowExitOnIdle: true,
      })
      .compile();

    const app = moduleRef.createNestApplication();
    try {
      const doc = buildOpenApiDocument(app);

      expect(doc.openapi).toMatch(/^3\.0\./);
      expect(doc.info.title).toBe('Ma3afer API');

      const healthGet = doc.paths['/health']?.get;
      expect(healthGet).toBeDefined();
      expect(healthGet?.operationId).toBe('getHealth');
      expect(healthGet?.responses['200']).toMatchObject({
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/HealthResponseDto' },
          },
        },
      });
      expect(healthGet?.responses['503']).toMatchObject({
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/HealthResponseDto' },
          },
        },
      });

      const schema = doc.components?.schemas?.HealthResponseDto;
      expect(schema).toBeDefined();
      expect(
        schema && 'properties' in schema
          ? Object.keys(schema.properties ?? {})
          : [],
      ).toEqual(expect.arrayContaining(['status', 'database', 'timestamp']));

      const first = serializeOpenApiDocument(doc);
      const second = serializeOpenApiDocument(buildOpenApiDocument(app));
      expect(first).toBe(second);
      expect(first.endsWith('\n')).toBe(true);
      expect(() => JSON.parse(first) as unknown).not.toThrow();
    } finally {
      await app.close();
    }
  });
});
