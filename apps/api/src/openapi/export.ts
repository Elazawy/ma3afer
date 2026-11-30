import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { generateOpenApiDocument } from './generate-openapi-document';
import { serializeOpenApiDocument } from './openapi';

async function exportOpenApi(): Promise<void> {
  const document = await generateOpenApiDocument();
  const outputPath = resolve(__dirname, '..', '..', 'openapi.json');
  writeFileSync(outputPath, serializeOpenApiDocument(document), 'utf8');
}

exportOpenApi().catch((error: unknown) => {
  console.error('Failed to export OpenAPI specification:', error);
  process.exitCode = 1;
});
