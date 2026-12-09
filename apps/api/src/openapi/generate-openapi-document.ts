import type { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { AUTH_CONFIG, resolveAuthConfig } from '../auth/auth.config';
import { DB_POOL_CONFIG } from '../prisma/db-pool.config';
import { PrismaService } from '../prisma/prisma.service';
import { buildOpenApiDocument } from './openapi';

/**
 * Generates the Ma3afer OpenAPI document without connecting to PostgreSQL or
 * requiring `DATABASE_URL` or production auth secrets to be set.
 */
export async function generateOpenApiDocument(): Promise<OpenAPIObject> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(DB_POOL_CONFIG)
    .useValue(null)
    .overrideProvider(PrismaService)
    .useValue({})
    .overrideProvider(AUTH_CONFIG)
    .useValue(resolveAuthConfig({ NODE_ENV: 'test' }))
    .compile();

  const app = moduleRef.createNestApplication({ logger: false });
  try {
    return buildOpenApiDocument(app);
  } finally {
    await app.close();
  }
}
