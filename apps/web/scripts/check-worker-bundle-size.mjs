import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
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

export const CLOUDFLARE_FREE_LIMIT_BYTES = 3 * 1024 * 1024; // 3 MiB per ADR-0005

export function formatMiB(bytes) {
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

/**
 * Parses CLI options (`--env <name>`, `--limit-bytes <n>`) for bundle-size checks.
 */
export function parseBundleCheckArgs(argv) {
  let env;
  let limitBytes = CLOUDFLARE_FREE_LIMIT_BYTES;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') {
      continue;
    }
    if (arg === '--env') {
      const value = argv[++i]?.trim();
      if (!value) {
        throw new Error('--env requires a Wrangler environment name');
      }
      env = value;
    } else if (arg === '--limit-bytes') {
      const raw = argv[++i];
      if (!/^\d+$/.test(String(raw)) || Number.parseInt(raw, 10) < 1) {
        throw new Error(
          `--limit-bytes must be a positive integer, received: "${raw}"`,
        );
      }
      limitBytes = Number.parseInt(raw, 10);
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  return { env, limitBytes };
}

/**
 * Computes raw and gzip-compressed sizes for emitted Worker code and WASM modules.
 */
export function evaluateWorkerBundleSize(
  outDir,
  limitBytes = CLOUDFLARE_FREE_LIMIT_BYTES,
) {
  const files = collectFiles(outDir).filter((filePath) => {
    const ext = filePath.split('.').pop()?.toLowerCase() ?? '';
    return ['js', 'mjs', 'cjs', 'wasm'].includes(ext);
  });

  if (files.length === 0) {
    throw new Error(
      'No Worker code or WASM files emitted by wrangler dry-run.',
    );
  }

  let totalRawBytes = 0;
  let totalGzipBytes = 0;

  for (const filePath of files) {
    const content = readFileSync(filePath);
    const compressed = gzipSync(content, { level: 9 });
    totalRawBytes += statSync(filePath).size;
    totalGzipBytes += compressed.length;
  }

  return {
    fileCount: files.length,
    totalRawBytes,
    totalGzipBytes,
    limitBytes,
    withinLimit: totalGzipBytes < limitBytes,
  };
}

/**
 * Renders a concise Markdown report for GitHub Actions step summaries.
 */
export function formatSummaryMarkdown(envLabel, result) {
  const status = result.withinLimit ? 'PASS' : 'FAIL';
  return [
    `### Cloudflare Worker Bundle Check (\`${envLabel}\`) — ${status}`,
    '',
    '| Metric | Value |',
    '|---|---|',
    `| Files | ${result.fileCount} |`,
    `| Raw size | ${formatMiB(result.totalRawBytes)} (${result.totalRawBytes} B) |`,
    `| Gzip size | ${formatMiB(result.totalGzipBytes)} (${result.totalGzipBytes} B) |`,
    `| Free-tier limit (ADR-0005) | ${formatMiB(result.limitBytes)} (${result.limitBytes} B) |`,
    '',
  ].join('\n');
}

function runCli() {
  const { env, limitBytes } = parseBundleCheckArgs(process.argv.slice(2));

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

    const wranglerArgs = [
      'deploy',
      '--dry-run',
      '--minify',
      '--outdir',
      dryRunOutDir,
      ...(env ? ['--env', env] : []),
    ];

    execFileSync(wranglerBin, wranglerArgs, {
      cwd: webRoot,
      stdio: 'pipe',
    });

    const result = evaluateWorkerBundleSize(dryRunOutDir, limitBytes);
    const envLabel = env ?? 'default';

    console.log(
      `Cloudflare Worker bundle check [${envLabel}] (${result.fileCount} file(s)): raw=${formatMiB(result.totalRawBytes)} (${result.totalRawBytes} B), gzip=${formatMiB(result.totalGzipBytes)} (${result.totalGzipBytes} B), limit=${formatMiB(result.limitBytes)} (${result.limitBytes} B)`,
    );

    const summaryPath = process.env.GITHUB_STEP_SUMMARY?.trim();
    if (summaryPath) {
      appendFileSync(summaryPath, formatSummaryMarkdown(envLabel, result));
    }

    if (!result.withinLimit) {
      console.error(
        `Compressed Cloudflare Worker bundle (${formatMiB(result.totalGzipBytes)}) exceeds the ${formatMiB(result.limitBytes)} Free-tier limit (ADR-0005).`,
      );
      process.exitCode = 1;
    }
  } finally {
    rmSync(dryRunOutDir, { recursive: true, force: true });
  }
}

const isEntrypoint =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  runCli();
}
