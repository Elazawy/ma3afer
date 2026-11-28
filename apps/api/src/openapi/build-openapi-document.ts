import { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';

function sortJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonValue);
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const sorted: Record<string, unknown> = {};
    for (const [key, entryValue] of entries) {
      sorted[key] = sortJsonValue(entryValue);
    }
    return sorted;
  }
  return value;
}

/**
 * Builds the Ma3afer OpenAPI 3 specification from NestJS Swagger metadata.
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Ma3afer API')
    .setDescription('Ma3afer online learning marketplace REST API')
    .setVersion('0.1.0')
    .build();

  return SwaggerModule.createDocument(app, config);
}

/**
 * Mounts the OpenAPI JSON endpoint (`/openapi.json`) and interactive docs (`/docs`).
 */
export function setupOpenApi(app: INestApplication): OpenAPIObject {
  const document = buildOpenApiDocument(app);
  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'openapi.json',
  });
  return document;
}

/**
 * Serializes an OpenAPI document deterministically with sorted keys and a trailing newline.
 */
export function serializeOpenApiDocument(document: OpenAPIObject): string {
  return `${JSON.stringify(sortJsonValue(document), null, 2)}\n`;
}
