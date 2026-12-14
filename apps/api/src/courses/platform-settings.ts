import {
  DEFAULT_MIN_LECTURE_PRICE_PIASTERS,
  PLATFORM_SETTING_DEFAULT_ID,
} from '@ma3afer/shared';
import type { PrismaClient } from '../generated/prisma/client';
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
