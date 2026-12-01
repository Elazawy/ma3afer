import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(__dirname, '..');
const openNextDir = resolve(webRoot, '.open-next');
const dryRunOutDir = resolve(openNextDir, '.bundle-check');

const CLOUDFLARE_FREE_LIMIT_BYTES = 3 * 1024 * 1024; // 3 MiB per ADR-0005

function formatMiB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function collectFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

if (!existsSync(resolve(openNextDir, 'worker.js'))) {
  console.error(
    'OpenNext worker build not found at apps/web/.open-next/worker.js. Run `pnpm build:cloudflare` first.',
  );
  process.exit(1);
}

rmSync(dryRunOutDir, { recursive: true, force: true });
mkdirSync(dryRunOutDir, { recursive: true });

try {
  const wranglerBin = resolve(
    webRoot,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'wrangler.cmd' : 'wrangler',
  );

  execFileSync(wranglerBin, ['deploy', '--dry-run', '--outdir', dryRunOutDir], {
    cwd: webRoot,
    stdio: 'pipe',
  });

  const files = collectFiles(dryRunOutDir).filter((filePath) => {
    const ext = filePath.split('.').pop()?.toLowerCase() ?? '';
    return ['js', 'mjs', 'cjs', 'wasm'].includes(ext);
  });

  if (files.length === 0) {
    console.error('No Worker code or WASM files emitted by wrangler dry-run.');
    process.exit(1);
  }

  let totalRawBytes = 0;
  let totalGzipBytes = 0;

  for (const filePath of files) {
    const content = readFileSync(filePath);
    const compressed = gzipSync(content, { level: 9 });
    totalRawBytes += statSync(filePath).size;
    totalGzipBytes += compressed.length;
  }

  console.log(
    `Cloudflare Worker bundle check (${files.length} file(s)): raw=${formatMiB(totalRawBytes)} (${totalRawBytes} B), gzip=${formatMiB(totalGzipBytes)} (${totalGzipBytes} B), limit=${formatMiB(CLOUDFLARE_FREE_LIMIT_BYTES)} (${CLOUDFLARE_FREE_LIMIT_BYTES} B)`,
  );

  if (totalGzipBytes >= CLOUDFLARE_FREE_LIMIT_BYTES) {
    console.error(
      `Compressed Cloudflare Worker bundle (${formatMiB(totalGzipBytes)}) exceeds the 3 MiB Free-tier limit (ADR-0005).`,
    );
    process.exitCode = 1;
  }
} finally {
  rmSync(dryRunOutDir, { recursive: true, force: true });
}
