import { resolveDbPoolConfig } from './db-pool.config';

describe('resolveDbPoolConfig (ADR-0005)', () => {
  const baseEnv = {
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/ma3afer',
  };

  it('uses safe defaults within Heroku Postgres Essential-0 20-connection ceiling', () => {
    expect(resolveDbPoolConfig(baseEnv)).toEqual({
      connectionString: baseEnv.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      allowExitOnIdle: true,
    });
  });

  it('accepts explicit valid pool bounds up to the rolling-deploy cap and timeout overrides', () => {
    expect(
      resolveDbPoolConfig({
        ...baseEnv,
        DB_POOL_MAX: '7',
        DB_POOL_IDLE_TIMEOUT_MS: '15000',
        DB_POOL_CONNECTION_TIMEOUT_MS: '2500',
      }),
    ).toEqual({
      connectionString: baseEnv.DATABASE_URL,
      max: 7,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 2500,
      allowExitOnIdle: true,
    });
  });

  it('throws when DATABASE_URL is missing or blank', () => {
    expect(() => resolveDbPoolConfig({})).toThrow(/DATABASE_URL/);
    expect(() => resolveDbPoolConfig({ DATABASE_URL: '   ' })).toThrow(
      /DATABASE_URL/,
    );
  });

  it.each(['0', '-2', '8', '10', '20', '5.5', '5px', 'abc'])(
    'rejects DB_POOL_MAX="%s" outside ADR-0005 safe range [1..7]',
    (invalidMax) => {
      expect(() =>
        resolveDbPoolConfig({ ...baseEnv, DB_POOL_MAX: invalidMax }),
      ).toThrow(/DB_POOL_MAX/);
    },
  );

  it.each(['0', '-100', '1.5', 'fast'])(
    'rejects invalid DB_POOL_IDLE_TIMEOUT_MS="%s"',
    (invalidTimeout) => {
      expect(() =>
        resolveDbPoolConfig({
          ...baseEnv,
          DB_POOL_IDLE_TIMEOUT_MS: invalidTimeout,
        }),
      ).toThrow(/DB_POOL_IDLE_TIMEOUT_MS/);
    },
  );

  it.each(['0', '-100', '1.5', 'fast'])(
    'rejects invalid DB_POOL_CONNECTION_TIMEOUT_MS="%s"',
    (invalidTimeout) => {
      expect(() =>
        resolveDbPoolConfig({
          ...baseEnv,
          DB_POOL_CONNECTION_TIMEOUT_MS: invalidTimeout,
        }),
      ).toThrow(/DB_POOL_CONNECTION_TIMEOUT_MS/);
    },
  );

  it.each([undefined, '', '   ', 'disable', 'DISABLE', 'false', 'False'])(
    'omits ssl configuration when DATABASE_SSL=%p',
    (sslMode) => {
      const config = resolveDbPoolConfig({
        ...baseEnv,
        ...(sslMode === undefined ? {} : { DATABASE_SSL: sslMode }),
      });
      expect(config.ssl).toBeUndefined();
    },
  );

  it.each(['no-verify', ' NO-VERIFY '])(
    'configures TLS without CA verification when DATABASE_SSL=%p',
    (sslMode) => {
      const config = resolveDbPoolConfig({
        ...baseEnv,
        DATABASE_SSL: sslMode,
      });
      expect(config.ssl).toEqual({ rejectUnauthorized: false });
    },
  );

  it.each(['require', 'REQUIRE', 'verify-full', 'true'])(
    'configures strict TLS verification when DATABASE_SSL=%p',
    (sslMode) => {
      const config = resolveDbPoolConfig({
        ...baseEnv,
        DATABASE_SSL: sslMode,
      });
      expect(config.ssl).toEqual({ rejectUnauthorized: true });
    },
  );

  it.each(['yes', '1', 'allow', 'prefer'])(
    'rejects unsupported DATABASE_SSL="%s"',
    (invalidSslMode) => {
      expect(() =>
        resolveDbPoolConfig({
          ...baseEnv,
          DATABASE_SSL: invalidSslMode,
        }),
      ).toThrow(/DATABASE_SSL/);
    },
  );
});
