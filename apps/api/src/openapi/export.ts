import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import {
  buildOpenApiDocument,
  serializeOpenApiDocument,
} from './build-openapi-document';

async function exportOpenApi(): Promise<void> {
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const injectedPlaceholder = !previousDatabaseUrl?.trim();
  if (injectedPlaceholder) {
    process.env.DATABASE_URL =
      'postgresql://openapi:openapi@127.0.0.1:1/openapi';
  }

  let app: Awaited<ReturnType<typeof NestFactory.create>> | undefined;
  try {
    app = await NestFactory.create(AppModule, { logger: false });
  } finally {
    if (injectedPlaceholder) {
      if (previousDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = previousDatabaseUrl;
      }
    }
  }

  try {
    const document = buildOpenApiDocument(app);
    const outputPath = resolve(__dirname, '..', '..', 'openapi.json');
    writeFileSync(outputPath, serializeOpenApiDocument(document), 'utf8');
  } finally {
    await app.close();
  }
}

void exportOpenApi();
