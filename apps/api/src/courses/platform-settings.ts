import {
  DEFAULT_MIN_LECTURE_PRICE_PIASTERS,
  DEFAULT_VIEW_LIMIT,
  type ViewLimitBounds,
  PLATFORM_SETTING_DEFAULT_ID,
} from '@ma3afer/shared';
import type { Prisma, PrismaClient } from '../generated/prisma/client';
import type { CoursesDbClient } from './courses-db.helpers';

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

/**
 * Reads the configured minimum paid Lecture price in piasters from `PlatformSetting`.
 */
export async function getMinLecturePricePiasters(
  db: CoursesDbClient,
): Promise<number> {
  const setting = await db.platformSetting.findUnique({
    where: { id: PLATFORM_SETTING_DEFAULT_ID },
    select: { minPricePiasters: true },
  });
  return setting?.minPricePiasters ?? DEFAULT_MIN_LECTURE_PRICE_PIASTERS;
}

// Serialize new terms and explicit Teacher edits with Admin changes.
export async function lockViewLimitBounds(tx: Prisma.TransactionClient) {
  const [bounds] = await tx.$queryRaw<ViewLimitBounds[]>`
    SELECT min_view_limit AS "minViewLimit", max_view_limit AS "maxViewLimit"
    FROM platform_settings WHERE id = ${PLATFORM_SETTING_DEFAULT_ID} FOR SHARE
  `;
  return bounds;
}

export async function defaultViewLimit(tx: Prisma.TransactionClient) {
  const { minViewLimit, maxViewLimit } = await lockViewLimitBounds(tx);
  return Math.max(minViewLimit, Math.min(DEFAULT_VIEW_LIMIT, maxViewLimit));
}
