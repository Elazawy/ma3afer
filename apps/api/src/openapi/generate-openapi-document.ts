import type { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { DB_POOL_CONFIG } from '../prisma/db-pool.config';
import { PrismaService } from '../prisma/prisma.service';
import { buildOpenApiDocument } from './openapi';

/**
 * Generates the Ma3afer OpenAPI document without connecting to PostgreSQL or
 * requiring `DATABASE_URL` to be set.
 */
export async function generateOpenApiDocument(): Promise<OpenAPIObject> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(DB_POOL_CONFIG)
    .useValue(null)
    .overrideProvider(PrismaService)
    .useValue({})
    .compile();

  const app = moduleRef.createNestApplication({ logger: false });
  try {
    return buildOpenApiDocument(app);
  } finally {
    await app.close();
  }
}
