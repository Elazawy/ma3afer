import {
  loadTestEnvironment,
  prepareTestDatabase,
  resolveTestDatabaseUrl,
} from './helpers/test-database';

export default function globalSetup(): void {
  loadTestEnvironment();
  const testDatabaseUrl = resolveTestDatabaseUrl(process.env);
  prepareTestDatabase(testDatabaseUrl);
}
