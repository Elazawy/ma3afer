import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ATTEMPTS = 10;
const DEFAULT_DELAY_MS = 3000;
const DEFAULT_TIMEOUT_MS = 5000;

function parsePositiveInt(raw, flagName) {
  if (!/^\d+$/.test(String(raw))) {
    throw new Error(`${flagName} must be a positive integer, received: "${raw}"`);
  }
  const value = Number.parseInt(raw, 10);
  if (value < 1) {
    throw new Error(`${flagName} must be >= 1, received: ${value}`);
  }
  return value;
}

function parseNonNegativeInt(raw, flagName) {
  if (!/^\d+$/.test(String(raw))) {
    throw new Error(
      `${flagName} must be a non-negative integer, received: "${raw}"`,
    );
  }
  return Number.parseInt(raw, 10);
}

/**
 * Parses CLI flags and target URL for deployed health smoke tests.
 */
export function parseSmokeTestArgs(argv) {
  let mode = 'api';
  let attempts = DEFAULT_ATTEMPTS;
  let delayMs = DEFAULT_DELAY_MS;
  let timeoutMs = DEFAULT_TIMEOUT_MS;
  let url = '';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--mode') {
      const value = argv[++i];
      if (value !== 'api' && value !== 'web') {
        throw new Error(`--mode must be "api" or "web", received: "${value}"`);
      }
      mode = value;
    } else if (arg === '--attempts') {
      attempts = parsePositiveInt(argv[++i], '--attempts');
    } else if (arg === '--delay-ms') {
      delayMs = parseNonNegativeInt(argv[++i], '--delay-ms');
    } else if (arg === '--timeout-ms') {
      timeoutMs = parsePositiveInt(argv[++i], '--timeout-ms');
    } else if (arg.startsWith('--')) {
      throw new Error(`Unknown option: ${arg}`);
    } else if (!url) {
      url = arg;
    } else {
      throw new Error(`Unexpected extra positional argument: ${arg}`);
    }
  }

  if (!url) {
    throw new Error('Target URL is required.');
  }

  return { url, mode, attempts, delayMs, timeoutMs };
}

/**
 * Validates that an API `/health` JSON body reports both API and database healthy.
 */
export function isValidApiHealthPayload(payload) {
  if (payload === null || typeof payload !== 'object') {
    return false;
  }
  const record = payload;
  return (
    record.status === 'ok' &&
    record.database === 'up' &&
    typeof record.timestamp === 'string' &&
    !Number.isNaN(Date.parse(record.timestamp))
  );
}

async function checkOnce({ url, mode, timeoutMs }) {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: mode === 'api' ? 'application/json' : 'text/html,*/*;q=0.8',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (response.status !== 200) {
    const bodySnippet = (await response.text()).slice(0, 300);
    throw new Error(
      `Expected HTTP 200 from ${url}, received ${response.status}${bodySnippet ? `: ${bodySnippet}` : ''}`,
    );
  }

  if (mode === 'api') {
    const raw = await response.text();
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error(`Invalid JSON payload from ${url}: ${raw.slice(0, 200)}`);
    }
    if (!isValidApiHealthPayload(parsed)) {
      throw new Error(
        `Invalid or unhealthy API health payload from ${url}: ${JSON.stringify(parsed)}`,
      );
    }
    return { status: response.status, payload: parsed };
  }

  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  if (!contentType.includes('text/html')) {
    throw new Error(
      `Expected text/html content-type from ${url}, received "${contentType || 'none'}"`,
    );
  }
  const html = await response.text();
  if (html.trim().length === 0) {
    throw new Error(`Received empty HTML body from ${url}`);
  }
  return { status: response.status, bodyLength: html.length };
}

/**
 * Polls a deployed API `/health` or web landing URL until it passes or retries exhaust.
 */
export async function runHealthSmokeTest({
  url,
  mode = 'api',
  attempts = DEFAULT_ATTEMPTS,
  delayMs = DEFAULT_DELAY_MS,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  logger = console,
}) {
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const outcome = await checkOnce({ url, mode, timeoutMs });
      logger.log(
        `Smoke test (${mode}) passed for ${url} on attempt ${attempt}/${attempts} (HTTP ${outcome.status}).`,
      );
      return { ...outcome, attemptsUsed: attempt };
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      logger.warn(
        `Smoke test (${mode}) attempt ${attempt}/${attempts} failed for ${url}: ${message}`,
      );
      if (attempt < attempts && delayMs > 0) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Smoke test failed for ${url}`);
}

const isEntrypoint =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  runHealthSmokeTest(parseSmokeTestArgs(process.argv.slice(2))).catch(
    (error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    },
  );
}
