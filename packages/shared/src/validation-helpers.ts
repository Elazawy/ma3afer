import { z } from 'zod';

const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0;

export function normalizeNumericInput(input: string): string {
  return input
    .replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (char) => {
      const code = char.charCodeAt(0);
      const offset =
        code >= EXTENDED_ARABIC_INDIC_ZERO
          ? EXTENDED_ARABIC_INDIC_ZERO
          : ARABIC_INDIC_ZERO;
      return String(code - offset);
    })
    .replace(/\u066B/g, '.')
    .trim();
}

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

export const MAX_VIDEO_URL_LENGTH = 2048;

export function isVideoUrl(value: string): boolean {
  if (value.length > MAX_VIDEO_URL_LENGTH) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.hostname.includes('.') &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

/**
 * Parses an ASCII or Arabic-Indic non-negative integer string, returning `null` if invalid or non-integer.
 */
export function parseNonNegativeIntegerInput(raw: string): number | null {
  const normalized = normalizeNumericInput(raw);
  if (!/^\d+$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  return Number.isSafeInteger(value) ? value : null;
}
