import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  CLOUDFLARE_FREE_LIMIT_BYTES,
  evaluateWorkerBundleSize,
  formatSummaryMarkdown,
  parseBundleCheckArgs,
} from './check-worker-bundle-size.mjs';

test('parseBundleCheckArgs parses defaults and explicit --env / --limit-bytes flags', () => {
  assert.deepEqual(parseBundleCheckArgs([]), {
    env: undefined,
    limitBytes: CLOUDFLARE_FREE_LIMIT_BYTES,
  });

  assert.deepEqual(
    parseBundleCheckArgs(['--env', 'production', '--limit-bytes', '1048576']),
    {
      env: 'production',
      limitBytes: 1_048_576,
    },
  );

  assert.deepEqual(parseBundleCheckArgs(['--env', 'staging']), {
    env: 'staging',
    limitBytes: CLOUDFLARE_FREE_LIMIT_BYTES,
  });

  assert.throws(() => parseBundleCheckArgs(['--env']), /--env/i);
  assert.throws(
    () => parseBundleCheckArgs(['--limit-bytes', '0']),
    /--limit-bytes/i,
  );
  assert.throws(
    () => parseBundleCheckArgs(['--limit-bytes', 'nope']),
    /--limit-bytes/i,
  );
});

test('evaluateWorkerBundleSize counts only Worker code/WASM files and enforces compressed limit', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ma3afer-bundle-test-'));
  try {
    mkdirSync(join(dir, 'nested'), { recursive: true });
    writeFileSync(
      join(dir, 'worker.js'),
      'export default { fetch() { return new Response("ok"); } };\n',
    );
    writeFileSync(join(dir, 'nested', 'chunk.mjs'), 'export const x = 1;\n');
    writeFileSync(
      join(dir, 'ignore.json'),
      JSON.stringify({ large: 'a'.repeat(50_000) }),
    );
    writeFileSync(join(dir, 'ignore.map'), 'a'.repeat(50_000));

    const smallResult = evaluateWorkerBundleSize(dir, 1024);
    assert.equal(smallResult.fileCount, 2);
    assert.equal(smallResult.withinLimit, true);
    assert.ok(smallResult.totalGzipBytes < 1024);

    // High-entropy random payload resists gzip compression and exceeds a 1 KiB test limit.
    writeFileSync(join(dir, 'heavy.wasm'), randomBytes(2048));
    const overResult = evaluateWorkerBundleSize(dir, 1024);
    assert.equal(overResult.fileCount, 3);
    assert.equal(overResult.withinLimit, false);
    assert.ok(overResult.totalGzipBytes >= 1024);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('evaluateWorkerBundleSize throws when no Worker code or WASM files exist', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ma3afer-bundle-empty-'));
  try {
    writeFileSync(join(dir, 'readme.txt'), 'not a worker');
    assert.throws(
      () => evaluateWorkerBundleSize(dir, CLOUDFLARE_FREE_LIMIT_BYTES),
      /No Worker code or WASM files/i,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('formatSummaryMarkdown formats PASS and FAIL bundle summaries', () => {
  const passMarkdown = formatSummaryMarkdown('production', {
    fileCount: 2,
    totalRawBytes: 5 * 1024 * 1024,
    totalGzipBytes: 1_129_123,
    limitBytes: CLOUDFLARE_FREE_LIMIT_BYTES,
    withinLimit: true,
  });
  assert.match(passMarkdown, /production/);
  assert.match(passMarkdown, /1\.08 MiB/);
  assert.match(passMarkdown, /3\.00 MiB/);
  assert.match(passMarkdown, /PASS/);

  const failMarkdown = formatSummaryMarkdown('staging', {
    fileCount: 1,
    totalRawBytes: 6 * 1024 * 1024,
    totalGzipBytes: 3_200_000,
    limitBytes: CLOUDFLARE_FREE_LIMIT_BYTES,
    withinLimit: false,
  });
  assert.match(failMarkdown, /staging/);
  assert.match(failMarkdown, /FAIL/);
});
