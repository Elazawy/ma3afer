import { z } from 'zod';

export function hasUniqueIds(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length;
}

export function createNormalizedTitleSchema(
  minLength: number,
  maxLength: number,
  errorMessage: string,
) {
  return z
    .string({ error: errorMessage })
    .transform((value) => value.trim().replace(/\s+/g, ' '))
    .refine((value) => value.length >= minLength && value.length <= maxLength, {
      message: errorMessage,
    });
}
