import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_API_BASE_URL = 'https://api.heroku.com';
const DEFAULT_POLL_INTERVAL_MS = 5000;
const DEFAULT_TIMEOUT_MS = 300_000;

/**
 * Parses CLI options for releasing Heroku container images.
 */
export function parseHerokuReleaseArgs(argv) {
  let appName = '';
  let webImageId = '';
  let releaseImageId = '';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--app') {
      appName = argv[++i] ?? '';
    } else if (arg === '--web-image') {
      webImageId = argv[++i] ?? '';
    } else if (arg === '--release-image') {
      releaseImageId = argv[++i] ?? '';
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (!appName.trim()) {
    throw new Error('--app is required');
  }
  if (!webImageId.trim()) {
    throw new Error('--web-image is required');
  }
  if (!releaseImageId.trim()) {
    throw new Error('--release-image is required');
  }

  return {
    appName: appName.trim(),
    webImageId: webImageId.trim(),
    releaseImageId: releaseImageId.trim(),
  };
}

async function fetchLatestRelease({ apiBaseUrl, appName, apiKey }) {
  const response = await fetch(`${apiBaseUrl}/apps/${appName}/releases`, {
    method: 'GET',
    headers: {
      authorization: `Bearer ${apiKey}`,
      accept: 'application/vnd.heroku+json; version=3',
      range: 'version ..; order=desc, max=1',
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `Failed to query Heroku releases (${response.status}): ${body}`,
    );
  }

  const releases = await response.json();
  return Array.isArray(releases) && releases.length > 0 ? releases[0] : null;
}

async function fetchReleaseLogs(outputStreamUrl) {
  if (!outputStreamUrl) {
    return '';
  }
  try {
    const response = await fetch(outputStreamUrl, { method: 'GET' });
    if (!response.ok) {
      return '';
    }
    return (await response.text()).trim();
  } catch {
    return '';
  }
}

/**
 * Triggers a Heroku container formation release (release + web) and waits for
 * the release-phase migration job to finish before returning.
 */
export async function releaseHerokuContainer({
  apiKey,
  appName,
  webImageId,
  releaseImageId,
  apiBaseUrl = DEFAULT_API_BASE_URL,
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  logger = console,
}) {
  if (!apiKey?.trim()) {
    throw new Error('apiKey (HEROKU_API_KEY) is required');
  }
  if (!appName?.trim()) {
    throw new Error('appName (HEROKU_APP_NAME) is required');
  }
  if (!webImageId?.trim() || !releaseImageId?.trim()) {
    throw new Error('Both webImageId and releaseImageId are required');
  }

  const normalizedBaseUrl = apiBaseUrl.replace(/\/+$/, '');
  const previousRelease = await fetchLatestRelease({
    apiBaseUrl: normalizedBaseUrl,
    appName,
    apiKey,
  });
  const previousVersion = previousRelease?.version ?? 0;

  const patchResponse = await fetch(
    `${normalizedBaseUrl}/apps/${appName}/formation`,
    {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${apiKey}`,
        accept: 'application/vnd.heroku+json; version=3.docker-releases',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        updates: [
          { type: 'release', docker_image: releaseImageId },
          { type: 'web', docker_image: webImageId },
        ],
      }),
    },
  );

  if (!patchResponse.ok) {
    const body = await patchResponse.text();
    throw new Error(
      `Heroku formation release failed (${patchResponse.status}): ${body}`,
    );
  }

  logger.log(
    `Triggered Heroku container release for "${appName}" (previous version=${previousVersion}). Polling release status...`,
  );

  const deadline = Date.now() + timeoutMs;
  while (Date.now() <= deadline) {
    const latest = await fetchLatestRelease({
      apiBaseUrl: normalizedBaseUrl,
      appName,
      apiKey,
    });

    if (latest && (latest.version ?? 0) > previousVersion) {
      if (latest.status === 'succeeded') {
        logger.log(
          `Heroku release v${latest.version} (${latest.id}) succeeded.`,
        );
        return latest;
      }
      if (latest.status === 'failed') {
        const logs = await fetchReleaseLogs(latest.output_stream_url);
        throw new Error(
          `Heroku release v${latest.version} (${latest.id}) failed.${logs ? `\n${logs}` : ''}`,
        );
      }
    }

    await new Promise((r) => setTimeout(r, pollIntervalMs));
  }

  throw new Error(
    `Timed out after ${timeoutMs} ms waiting for Heroku release on "${appName}" to complete.`,
  );
}

const isEntrypoint =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const args = parseHerokuReleaseArgs(process.argv.slice(2));
  releaseHerokuContainer({
    apiKey: process.env.HEROKU_API_KEY ?? '',
    ...args,
  }).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
