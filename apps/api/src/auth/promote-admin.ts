import type { CurrentUser } from '@ma3afer/shared';
import { UserRole, type PrismaClient } from '../generated/prisma/client';
import { toCurrentUser } from './auth.service';

export interface PromoteAdminArgs {
  readonly email: string;
}

export interface PromoteAdminResult {
  readonly status: 'promoted' | 'already_admin';
  readonly user: CurrentUser;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw: string): string {
  const normalized = raw.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) {
    throw new Error(`Expected a valid email address, received: "${raw}"`);
  }
  return normalized;
}

/**
 * Parses CLI arguments or `ADMIN_EMAIL` fallback for the admin bootstrap command.
 */
export function parsePromoteAdminArgs(
  argv: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): PromoteAdminArgs {
  let rawEmail: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--email') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        throw new Error('Flag --email requires an email address value.');
      }
      rawEmail = next;
      break;
    }
    if (arg.startsWith('--email=')) {
      rawEmail = arg.slice('--email='.length);
      break;
    }
    if (!arg.startsWith('-') && rawEmail === undefined) {
      rawEmail = arg;
    }
  }

  if (rawEmail === undefined) {
    rawEmail = env.ADMIN_EMAIL;
  }

  if (!rawEmail || rawEmail.trim().length === 0) {
    throw new Error(
      'Missing user email. Pass --email <address> or set ADMIN_EMAIL.',
    );
  }

  return { email: normalizeEmail(rawEmail) };
}

/**
 * Idempotently promotes an existing user (by email) to the `ADMIN` role.
 */
export async function promoteUserToAdmin(
  prisma: PrismaClient,
  rawEmail: string,
): Promise<PromoteAdminResult> {
  const email = normalizeEmail(rawEmail);
  const existing = await prisma.user.findUnique({ where: { email } });

  if (!existing) {
    throw new Error(
      `No user found with email "${email}". Sign in with Google first before promoting.`,
    );
  }

  if (existing.role === UserRole.ADMIN) {
    return {
      status: 'already_admin',
      user: toCurrentUser(existing),
    };
  }

  const updated = await prisma.user.update({
    where: { id: existing.id },
    data: { role: UserRole.ADMIN },
  });

  return {
    status: 'promoted',
    user: toCurrentUser(updated),
  };
}
