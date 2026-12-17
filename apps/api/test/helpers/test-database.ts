import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { userInfo } from 'node:os';
import { resolve } from 'node:path';
import { config as loadDotenv } from 'dotenv';
import type { PrismaService } from '../../src/prisma/prisma.service';
import { seedAcademicCatalog } from '../../src/catalog/academic-catalog.seed';
import { seedPlatformSettings } from '../../src/courses/platform-settings';

export const apiRoot = resolve(__dirname, '..', '..');

/**
 * Loads test environment files without overwriting variables already set in `process.env`.
 */
export function loadTestEnvironment(): void {
  for (const filename of ['.env.test.local', '.env.test', '.env']) {
    const filePath = resolve(apiRoot, filename);
    if (existsSync(filePath)) {
      loadDotenv({ path: filePath, quiet: true });
    }
  }
}

/**
 * Resolves `TEST_DATABASE_URL` strictly for integration tests, refusing to fall back
 * to or collide with `DATABASE_URL`.
 */
export function resolveTestDatabaseUrl(
  env: NodeJS.ProcessEnv = process.env,
): string {
  const testDatabaseUrl = env.TEST_DATABASE_URL?.trim();
  if (!testDatabaseUrl) {
    throw new Error(
      'TEST_DATABASE_URL must be set to run API integration tests (refusing to fall back to DATABASE_URL). Set TEST_DATABASE_URL in apps/api/.env.test.local or your environment.',
    );
  }

  const primaryDatabaseUrl = env.DATABASE_URL?.trim();
  if (primaryDatabaseUrl && primaryDatabaseUrl === testDatabaseUrl) {
    throw new Error(
      'TEST_DATABASE_URL must not match DATABASE_URL to prevent running integration tests against the primary database.',
    );
  }

  return testDatabaseUrl;
}

/**
 * Returns whether at least one generated Prisma migration directory exists under `prisma/migrations`.
 */
export function hasPrismaMigrations(rootDir: string = apiRoot): boolean {
  const migrationsDir = resolve(rootDir, 'prisma', 'migrations');
  if (!existsSync(migrationsDir)) {
    return false;
  }
  return readdirSync(migrationsDir, { withFileTypes: true }).some((entry) =>
    entry.isDirectory(),
  );
}

/**
 * Adapts libpq-style Unix-socket PostgreSQL URLs (e.g. `postgresql:///db?host=/var/run/postgresql`)
 * for Prisma's CLI engine, which requires a non-empty host (`localhost`) and explicit username
 * alongside the `?host=/...` socket path. Standard TCP URLs are returned unchanged.
 */
export function toPrismaCliDatabaseUrl(
  connectionString: string,
  fallbackUser?: string,
): string {
  const withHost = connectionString.replace(
    /^(postgres(?:ql)?:\/\/[^/?#]*@)\//,
    '$1localhost/',
  );
  let url: URL;
  try {
    url = new URL(withHost);
  } catch {
    return connectionString;
  }

  const socketHost = url.searchParams.get('host');
  if (!socketHost?.startsWith('/')) {
    return connectionString;
  }

  if (!url.hostname) {
    url.hostname = 'localhost';
  }
  if (!url.username) {
    const user =
      fallbackUser?.trim() ||
      process.env.PGUSER?.trim() ||
      process.env.USER?.trim() ||
      userInfo().username;
    if (user) {
      url.username = user;
    }
  }
  return url.toString();
}

/**
 * Applies Prisma migrations (or pushes schema if no migrations exist yet) to the test database.
 */
export function prepareTestDatabase(testDatabaseUrl: string): void {
  const prismaBin = resolve(apiRoot, 'node_modules', '.bin', 'prisma');
  const args = hasPrismaMigrations()
    ? ['migrate', 'deploy']
    : ['db', 'push', '--accept-data-loss'];

  try {
    execFileSync(prismaBin, args, {
      cwd: apiRoot,
      env: {
        ...process.env,
        DATABASE_URL: toPrismaCliDatabaseUrl(testDatabaseUrl),
      },
      stdio: 'pipe',
    });
  } catch (error) {
    const stderr =
      error instanceof Error && 'stderr' in error
        ? (error as { stderr?: Buffer | string }).stderr
        : undefined;
    const details =
      typeof stderr === 'string'
        ? stderr
        : Buffer.isBuffer(stderr)
          ? stderr.toString('utf8')
          : error instanceof Error
            ? error.message
            : String(error);
    throw new Error(
      `Failed to prepare test database via "prisma ${args.join(' ')}": ${details}`,
    );
  }
}

/**
 * Builds a `TRUNCATE TABLE ... RESTART IDENTITY CASCADE` statement for non-migration public tables.
 */
export function buildTruncatePublicTablesSql(
  tableNames: readonly string[],
): string | null {
  const targets = tableNames.filter((name) => name !== '_prisma_migrations');
  if (targets.length === 0) {
    return null;
  }
  const quoted = targets
    .map((name) => `"public"."${name.replace(/"/g, '""')}"`)
    .join(', ');
  return `TRUNCATE TABLE ${quoted} RESTART IDENTITY CASCADE`;
}

/**
 * Truncates all non-migration tables in the `public` schema and resets sequences.
 */
export async function resetTestDatabase(prisma: PrismaService): Promise<void> {
  const rows = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> '_prisma_migrations'
  `;
  const sql = buildTruncatePublicTablesSql(rows.map((row) => row.tablename));
  if (sql) {
    // Only the isolated test reset may clear posted entries. The table lock
    // and trigger change are transactional, including on a failed reset.
    await prisma.$transaction([
      prisma.$executeRaw`ALTER TABLE ledger_entries DISABLE TRIGGER prevent_ledger_truncate`,
      prisma.$executeRawUnsafe(sql),
      prisma.$executeRaw`ALTER TABLE ledger_entries ENABLE TRIGGER prevent_ledger_truncate`,
    ]);
  }
  await seedAcademicCatalog(prisma);
  await seedPlatformSettings(prisma);
}
