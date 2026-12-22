import {
  DEFAULT_MIN_LECTURE_PRICE_PIASTERS,
  DEFAULT_VIEW_LIMIT,
  type ViewLimitBounds,
  type ContentLimits,
  PLATFORM_SETTING_DEFAULT_ID,
} from '@ma3afer/shared';
import type { Prisma, PrismaClient } from '../generated/prisma/client';

export const contentLimitsQuery = {
  where: { id: PLATFORM_SETTING_DEFAULT_ID },
  select: {
    minPricePiasters: true,
    minViewLimit: true,
    maxViewLimit: true,
    maxEarlyExpiryDays: true,
    maxLateExpiryDays: true,
  },
} as const;

/**
 * Idempotently seeds the singleton `PlatformSetting` row for tests and local resets
 * without overwriting an existing configured `minPricePiasters`.
 */
export async function seedPlatformSettings(
  prisma: PrismaClient,
): Promise<void> {
  await prisma.platformSetting.upsert({
    where: { id: PLATFORM_SETTING_DEFAULT_ID },
    update: {},
    create: {
      id: PLATFORM_SETTING_DEFAULT_ID,
      minPricePiasters: DEFAULT_MIN_LECTURE_PRICE_PIASTERS,
    },
  });
}

// Use one set of terms through commit, even when an Admin saves mid-edit.
export async function lockContentLimits(tx: Prisma.TransactionClient) {
  const [limits] = await tx.$queryRaw<ContentLimits[]>`
    SELECT min_price_piasters AS "minPricePiasters",
           min_view_limit AS "minViewLimit", max_view_limit AS "maxViewLimit",
           max_early_expiry_days AS "maxEarlyExpiryDays",
           max_late_expiry_days AS "maxLateExpiryDays"
    FROM platform_settings WHERE id = ${PLATFORM_SETTING_DEFAULT_ID} FOR SHARE
  `;
  return limits;
}

export function defaultViewLimit({
  minViewLimit,
  maxViewLimit,
}: ViewLimitBounds) {
  return Math.max(minViewLimit, Math.min(DEFAULT_VIEW_LIMIT, maxViewLimit));
}
