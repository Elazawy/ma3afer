import { BadRequestException } from '@nestjs/common';
import { COURSE_OUTLINE_ERROR_CODES } from '@ma3afer/shared';

export function validateReorderPermutation(
  existing: ReadonlyArray<{ id: string; sortOrder: number }>,
  requestedIds: readonly string[],
  errorMessage: string,
): { changed: boolean; maxSortOrder: number } {
  const existingIds = new Set(existing.map((item) => item.id));
  if (
    existing.length !== requestedIds.length ||
    requestedIds.some((id) => !existingIds.has(id))
  ) {
    throw new BadRequestException({
      statusCode: 400,
      error: 'Bad Request',
      code: COURSE_OUTLINE_ERROR_CODES.INVALID_REORDER_IDS,
      message: errorMessage,
    });
  }

  let changed = false;
  let maxSortOrder = 0;
  for (let index = 0; index < existing.length; index += 1) {
    const item = existing[index];
    if (!item) {
      continue;
    }
    if (item.sortOrder > maxSortOrder) {
      maxSortOrder = item.sortOrder;
    }
    if (item.id !== requestedIds[index] || item.sortOrder !== index + 1) {
      changed = true;
    }
  }

  return { changed, maxSortOrder };
}

export async function applyTwoPhaseSortOrder(
  orderedIds: readonly string[],
  maxSortOrder: number,
  setSortOrder: (
    id: string,
    sortOrder: number,
    finalPhase: boolean,
  ) => Promise<void>,
): Promise<void> {
  const offset = maxSortOrder + 1;
  for (let index = 0; index < orderedIds.length; index += 1) {
    const id = orderedIds[index];
    if (id) {
      await setSortOrder(id, offset + index + 1, false);
    }
  }
  for (let index = 0; index < orderedIds.length; index += 1) {
    const id = orderedIds[index];
    if (id) {
      await setSortOrder(id, index + 1, true);
    }
  }
}
