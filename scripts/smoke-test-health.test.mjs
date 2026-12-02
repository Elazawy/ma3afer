import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {
  isValidApiHealthPayload,
  parseSmokeTestArgs,
  runHealthSmokeTest,
} from './smoke-test-health.mjs';

async function withLocalServer(handler, fn) {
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

test('parseSmokeTestArgs parses defaults and explicit overrides', () => {
  assert.deepEqual(parseSmokeTestArgs(['https://api.mo3afer.com/health']), {
    url: 'https://api.mo3afer.com/health',
    mode: 'api',
    attempts: 10,
    delayMs: 3000,
    timeoutMs: 5000,
  });

  assert.deepEqual(
    parseSmokeTestArgs([
      '--mode',
      'web',
      '--attempts',
      '3',
      '--delay-ms',
      '50',
      '--timeout-ms',
      '1000',
      'https://mo3afer.com',
    ]),
    {
      url: 'https://mo3afer.com',
      mode: 'web',
      attempts: 3,
      delayMs: 50,
      timeoutMs: 1000,
    },
  );
});

test('parseSmokeTestArgs rejects missing URL, unknown mode, or invalid numbers', () => {
  assert.throws(() => parseSmokeTestArgs([]), /URL/i);
  assert.throws(
    () => parseSmokeTestArgs(['--mode', 'worker', 'https://mo3afer.com']),
    /mode/i,
  );
  assert.throws(
    () => parseSmokeTestArgs(['--attempts', '0', 'https://mo3afer.com']),
    /attempts/i,
  );
  assert.throws(
    () => parseSmokeTestArgs(['--delay-ms', '-1', 'https://mo3afer.com']),
    /delay-ms/i,
  );
  assert.throws(
    () => parseSmokeTestArgs(['--timeout-ms', 'abc', 'https://mo3afer.com']),
    /timeout-ms/i,
  );
});

test('isValidApiHealthPayload validates healthy API payload shape', () => {
  assert.equal(
    isValidApiHealthPayload({
      status: 'ok',
      database: 'up',
      timestamp: '2026-12-02T00:00:00.000Z',
    }),
    true,
  );
  assert.equal(
    isValidApiHealthPayload({
      status: 'degraded',
      database: 'down',
      timestamp: '2026-12-02T00:00:00.000Z',
    }),
    false,
  );
  assert.equal(
    isValidApiHealthPayload({
      status: 'ok',
      database: 'down',
      timestamp: '2026-12-02T00:00:00.000Z',
    }),
    false,
  );
  assert.equal(
    isValidApiHealthPayload({
      status: 'ok',
      database: 'up',
      timestamp: 'not-a-date',
    }),
    false,
  );
});

test('runHealthSmokeTest (api) succeeds on HTTP 200 healthy response', async () => {
  await withLocalServer(
    (_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'ok',
          database: 'up',
          timestamp: '2026-12-02T00:00:00.000Z',
        }),
      );
    },
    async (baseUrl) => {
      const result = await runHealthSmokeTest({
        url: `${baseUrl}/health`,
        mode: 'api',
        attempts: 2,
        delayMs: 10,
        timeoutMs: 1000,
      });
      assert.equal(result.status, 200);
      assert.equal(result.attemptsUsed, 1);
    },
  );
});

test('runHealthSmokeTest (api) retries transient 503 and succeeds on subsequent 200', async () => {
  let count = 0;
  await withLocalServer(
    (_req, res) => {
      count += 1;
      if (count === 1) {
        res.writeHead(503, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            status: 'degraded',
            database: 'down',
            timestamp: '2026-12-02T00:00:00.000Z',
          }),
        );
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'ok',
          database: 'up',
          timestamp: '2026-12-02T00:00:01.000Z',
        }),
      );
    },
    async (baseUrl) => {
      const result = await runHealthSmokeTest({
        url: `${baseUrl}/health`,
        mode: 'api',
        attempts: 3,
        delayMs: 10,
        timeoutMs: 1000,
      });
      assert.equal(result.status, 200);
      assert.equal(result.attemptsUsed, 2);
    },
  );
});

test('runHealthSmokeTest (api) fails on persistent 503, HTTP 500, or invalid JSON payload', async () => {
  await withLocalServer(
    (_req, res) => {
      res.writeHead(503, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'degraded',
          database: 'down',
          timestamp: '2026-12-02T00:00:00.000Z',
        }),
      );
    },
    async (baseUrl) => {
      await assert.rejects(
        () =>
          runHealthSmokeTest({
            url: `${baseUrl}/health`,
            mode: 'api',
            attempts: 2,
            delayMs: 5,
            timeoutMs: 1000,
          }),
        /503/,
      );
    },
  );

  await withLocalServer(
    (_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', database: 'down' }));
    },
    async (baseUrl) => {
      await assert.rejects(
        () =>
          runHealthSmokeTest({
            url: `${baseUrl}/health`,
            mode: 'api',
            attempts: 1,
            delayMs: 5,
            timeoutMs: 1000,
          }),
        /invalid/i,
      );
    },
  );

  await withLocalServer(
    (_req, res) => {
      res.writeHead(500, { 'content-type': 'text/plain' });
      res.end('Internal Error');
    },
    async (baseUrl) => {
      await assert.rejects(
        () =>
          runHealthSmokeTest({
            url: `${baseUrl}/health`,
            mode: 'api',
            attempts: 1,
            delayMs: 5,
            timeoutMs: 1000,
          }),
        /500/,
      );
    },
  );
});

test('runHealthSmokeTest (web) succeeds on HTML 200 and rejects 500 or non-HTML/empty responses', async () => {
  await withLocalServer(
    (_req, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html lang="ar" dir="rtl"><body>معافر</body></html>');
    },
    async (baseUrl) => {
      const result = await runHealthSmokeTest({
        url: baseUrl,
        mode: 'web',
        attempts: 1,
        delayMs: 5,
        timeoutMs: 1000,
      });
      assert.equal(result.status, 200);
      assert.equal(result.attemptsUsed, 1);
    },
  );

  await withLocalServer(
    (_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    },
    async (baseUrl) => {
      await assert.rejects(
        () =>
          runHealthSmokeTest({
            url: baseUrl,
            mode: 'web',
            attempts: 1,
            delayMs: 5,
            timeoutMs: 1000,
          }),
        /html/i,
      );
    },
  );

  await withLocalServer(
    (_req, res) => {
      res.writeHead(500, { 'content-type': 'text/html' });
      res.end('<html>error</html>');
    },
    async (baseUrl) => {
      await assert.rejects(
        () =>
          runHealthSmokeTest({
            url: baseUrl,
            mode: 'web',
            attempts: 1,
            delayMs: 5,
            timeoutMs: 1000,
          }),
        /500/,
      );
    },
  );
});
