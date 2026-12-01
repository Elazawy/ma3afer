import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(__dirname, '..');
const openApiSpecPath = resolve(webRoot, '..', 'api', 'openapi.json');
const committedClientPath = resolve(
  webRoot,
  'src',
  'lib',
  'api',
  'generated',
  'schema.d.ts',
);

const tempDir = mkdtempSync(join(tmpdir(), 'ma3afer-openapi-check-'));
const tempOutputPath = join(tempDir, 'schema.d.ts');

try {
  const cliBin = resolve(
    webRoot,
    'node_modules',
    '.bin',
    process.platform === 'win32'
      ? 'openapi-typescript.cmd'
      : 'openapi-typescript',
  );

  execFileSync(cliBin, [openApiSpecPath, '-o', tempOutputPath], {
    cwd: webRoot,
    stdio: 'pipe',
  });

  const expected = readFileSync(tempOutputPath, 'utf8');
  const actual = readFileSync(committedClientPath, 'utf8');

  if (actual !== expected) {
    console.error(
      'OpenAPI contract drift detected between apps/api/openapi.json and apps/web/src/lib/api/generated/schema.d.ts.\nRun `pnpm openapi:generate` from the repository root and commit the updated schema.',
    );
    process.exitCode = 1;
  } else {
    console.log(
      'OpenAPI client is in sync with apps/api/openapi.json (zero contract drift).',
    );
  }
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
