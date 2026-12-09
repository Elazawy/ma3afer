import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import {
  parsePromoteAdminArgs,
  promoteUserToAdmin,
} from '../auth/promote-admin';
import { PrismaClient } from '../generated/prisma/client';
import { resolveDbPoolConfig } from '../prisma/db-pool.config';

async function main(): Promise<void> {
  const { email } = parsePromoteAdminArgs(process.argv.slice(2), process.env);
  const poolConfig = resolveDbPoolConfig(process.env);
  const pool = new Pool(poolConfig);
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const result = await promoteUserToAdmin(prisma, email);
    if (result.status === 'already_admin') {
      console.log(
        `User "${result.user.email}" (${result.user.id}) is already ADMIN.`,
      );
    } else {
      console.log(
        `Promoted user "${result.user.email}" (${result.user.id}) to ADMIN.`,
      );
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Admin promotion failed: ${message}`);
  process.exitCode = 1;
});
