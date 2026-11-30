import { PrismaService } from '../src/prisma/prisma.service';
import { withTestApp } from './helpers/create-test-app';
import {
  buildTruncatePublicTablesSql,
  resetTestDatabase,
  resolveTestDatabaseUrl,
  toPrismaCliDatabaseUrl,
} from './helpers/test-database';

describe('Test database harness (e2e)', () => {
  it('refuses to fall back to DATABASE_URL when TEST_DATABASE_URL is unset', () => {
    expect(() =>
      resolveTestDatabaseUrl({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/ma3afer_dev',
      }),
    ).toThrow(/TEST_DATABASE_URL/);
  });

  it('refuses when TEST_DATABASE_URL matches DATABASE_URL', () => {
    const sharedUrl = 'postgresql://user:pass@localhost:5432/ma3afer_dev';
    expect(() =>
      resolveTestDatabaseUrl({
        DATABASE_URL: sharedUrl,
        TEST_DATABASE_URL: sharedUrl,
      }),
    ).toThrow(/must not match DATABASE_URL/);
  });

  it('builds a properly quoted TRUNCATE statement excluding _prisma_migrations', () => {
    expect(buildTruncatePublicTablesSql([])).toBeNull();
    expect(buildTruncatePublicTablesSql(['_prisma_migrations'])).toBeNull();
    expect(
      buildTruncatePublicTablesSql([
        '_prisma_migrations',
        'users',
        'ledger_entries',
      ]),
    ).toBe(
      'TRUNCATE TABLE "public"."users", "public"."ledger_entries" RESTART IDENTITY CASCADE',
    );
  });

  it('normalizes Unix-socket URLs for Prisma CLI while leaving TCP URLs unchanged', () => {
    expect(
      toPrismaCliDatabaseUrl(
        'postgresql:///ma3afer_test?host=/var/run/postgresql',
        'tester',
      ),
    ).toBe(
      'postgresql://tester@localhost/ma3afer_test?host=/var/run/postgresql',
    );

    expect(
      toPrismaCliDatabaseUrl(
        'postgresql://custom@/ma3afer_test?host=/var/run/postgresql',
      ),
    ).toBe(
      'postgresql://custom@localhost/ma3afer_test?host=/var/run/postgresql',
    );

    const tcpUrl =
      'postgresql://postgres:postgres@localhost:5432/ma3afer_test?schema=public';
    expect(toPrismaCliDatabaseUrl(tcpUrl)).toBe(tcpUrl);
  });

  it('resets the real test PostgreSQL database cleanly', async () => {
    await withTestApp(async (app) => {
      const prisma = app.get(PrismaService);
      await expect(resetTestDatabase(prisma)).resolves.toBeUndefined();
    });
  });
});
