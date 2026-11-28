import {
  DEFAULT_DB_POOL_CONNECTION_TIMEOUT_MS,
  DEFAULT_DB_POOL_IDLE_TIMEOUT_MS,
  DEFAULT_DB_POOL_MAX,
  HEROKU_ESSENTIAL_0_MAX_CONNECTIONS,
  MAX_ALLOWED_DB_POOL_MAX,
  resolveDbPoolConfig,
} from './db-pool.config';

describe('resolveDbPoolConfig (ADR-0005)', () => {
  const baseEnv = {
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/ma3afer',
  };

  it('uses safe defaults within Heroku Postgres Essential-0 20-connection ceiling', () => {
    expect(HEROKU_ESSENTIAL_0_MAX_CONNECTIONS).toBe(20);
    expect(MAX_ALLOWED_DB_POOL_MAX).toBeLessThan(
      HEROKU_ESSENTIAL_0_MAX_CONNECTIONS,
    );

    expect(resolveDbPoolConfig(baseEnv)).toEqual({
      connectionString: baseEnv.DATABASE_URL,
      max: DEFAULT_DB_POOL_MAX,
      idleTimeoutMillis: DEFAULT_DB_POOL_IDLE_TIMEOUT_MS,
      connectionTimeoutMillis: DEFAULT_DB_POOL_CONNECTION_TIMEOUT_MS,
      allowExitOnIdle: true,
    });
  });

  it('accepts explicit valid pool bounds and timeout overrides', () => {
    expect(
      resolveDbPoolConfig({
        ...baseEnv,
        DB_POOL_MAX: '8',
        DB_POOL_IDLE_TIMEOUT_MS: '15000',
        DB_POOL_CONNECTION_TIMEOUT_MS: '2500',
      }),
    ).toEqual({
      connectionString: baseEnv.DATABASE_URL,
      max: 8,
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

  it.each(['0', '-2', '11', '20', '5.5', '5px', 'abc'])(
    'rejects DB_POOL_MAX="%s" outside ADR-0005 safe range [1..10]',
    (invalidMax) => {
      expect(() =>
        resolveDbPoolConfig({ ...baseEnv, DB_POOL_MAX: invalidMax }),
      ).toThrow(/DB_POOL_MAX/);
    },
  );

  it.each(['0', '-100', '1.5', 'fast'])(
    'rejects invalid timeout value "%s"',
    (invalidTimeout) => {
      expect(() =>
        resolveDbPoolConfig({
          ...baseEnv,
          DB_POOL_IDLE_TIMEOUT_MS: invalidTimeout,
        }),
      ).toThrow(/DB_POOL_IDLE_TIMEOUT_MS/);

      expect(() =>
        resolveDbPoolConfig({
          ...baseEnv,
          DB_POOL_CONNECTION_TIMEOUT_MS: invalidTimeout,
        }),
      ).toThrow(/DB_POOL_CONNECTION_TIMEOUT_MS/);
    },
  );
});
