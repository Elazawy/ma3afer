import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {
  parseHerokuReleaseArgs,
  releaseHerokuContainer,
} from './heroku-release.mjs';

async function withMockHerokuServer(handler, fn) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

test('parseHerokuReleaseArgs parses CLI arguments and rejects missing values', () => {
  assert.deepEqual(
    parseHerokuReleaseArgs([
      '--app',
      'ma3afer-api-prod',
      '--web-image',
      'sha256:web123',
      '--release-image',
      'sha256:rel456',
    ]),
    {
      appName: 'ma3afer-api-prod',
      webImageId: 'sha256:web123',
      releaseImageId: 'sha256:rel456',
    },
  );

  assert.throws(
    () =>
      parseHerokuReleaseArgs([
        '--app',
        'ma3afer-api-prod',
        '--web-image',
        'sha256:web123',
      ]),
    /release-image/i,
  );
});

test('releaseHerokuContainer fails fast when required inputs are missing', async () => {
  await assert.rejects(
    () =>
      releaseHerokuContainer({
        apiKey: '',
        appName: 'ma3afer-api-prod',
        webImageId: 'sha256:web',
        releaseImageId: 'sha256:rel',
      }),
    /apiKey/i,
  );
});

test('releaseHerokuContainer updates formation and polls until release succeeds', async () => {
  let formationPayload = null;
  let formationHeaders = null;
  let releasePollCount = 0;

  await withMockHerokuServer(
    async (req, res) => {
      if (
        req.method === 'PATCH' &&
        req.url === '/apps/ma3afer-api-prod/formation'
      ) {
        formationHeaders = req.headers;
        const chunks = [];
        for await (const chunk of req) {
          chunks.push(chunk);
        }
        formationPayload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (
        req.method === 'GET' &&
        req.url === '/apps/ma3afer-api-prod/releases'
      ) {
        releasePollCount += 1;
        // First GET (before PATCH) sees v4, then pending v5, then succeeded v5.
        if (releasePollCount === 1) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify([{ id: 'rel-4', version: 4, status: 'succeeded' }]),
          );
          return;
        }
        if (releasePollCount === 2) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify([{ id: 'rel-5', version: 5, status: 'pending' }]),
          );
          return;
        }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify([{ id: 'rel-5', version: 5, status: 'succeeded' }]),
        );
        return;
      }

      res.writeHead(404);
      res.end();
    },
    async (baseUrl) => {
      const release = await releaseHerokuContainer({
        apiKey: 'test-token',
        appName: 'ma3afer-api-prod',
        webImageId: 'sha256:web',
        releaseImageId: 'sha256:rel',
        apiBaseUrl: baseUrl,
        pollIntervalMs: 10,
        timeoutMs: 2000,
      });

      assert.equal(formationHeaders.authorization, 'Bearer test-token');
      assert.equal(
        formationHeaders.accept,
        'application/vnd.heroku+json; version=3.docker-releases',
      );
      assert.deepEqual(formationPayload, {
        updates: [
          { type: 'release', docker_image: 'sha256:rel' },
          { type: 'web', docker_image: 'sha256:web' },
        ],
      });
      assert.equal(release.id, 'rel-5');
      assert.equal(release.version, 5);
      assert.equal(release.status, 'succeeded');
    },
  );
});

test('releaseHerokuContainer surfaces release output logs when release fails', async () => {
  let getReleasesCount = 0;

  await withMockHerokuServer(
    (req, res) => {
      if (
        req.method === 'PATCH' &&
        req.url === '/apps/ma3afer-api-prod/formation'
      ) {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (
        req.method === 'GET' &&
        req.url === '/apps/ma3afer-api-prod/releases'
      ) {
        getReleasesCount += 1;
        const status = getReleasesCount === 1 ? 'succeeded' : 'failed';
        const version = getReleasesCount === 1 ? 7 : 8;
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify([
            {
              id: `rel-${version}`,
              version,
              status,
              output_stream_url: `http://127.0.0.1:${req.socket.localPort}/logs/rel-${version}`,
            },
          ]),
        );
        return;
      }

      if (req.method === 'GET' && req.url === '/logs/rel-8') {
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end('Error: P1001 Can not reach database server');
        return;
      }

      res.writeHead(404);
      res.end();
    },
    async (baseUrl) => {
      await assert.rejects(
        () =>
          releaseHerokuContainer({
            apiKey: 'test-token',
            appName: 'ma3afer-api-prod',
            webImageId: 'sha256:web',
            releaseImageId: 'sha256:rel',
            apiBaseUrl: baseUrl,
            pollIntervalMs: 10,
            timeoutMs: 2000,
          }),
        /P1001 Can not reach database server/,
      );
    },
  );
});
