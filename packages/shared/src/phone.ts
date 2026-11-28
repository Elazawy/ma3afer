import { z } from 'zod';

const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0;
const EGYPTIAN_MOBILE_PATTERN = /^(?:\+20|0020|20|0)(1[0125]\d{8})$/;

function toAsciiDigits(input: string): string {
  return input.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (char) => {
    const code = char.charCodeAt(0);
    const offset =
      code >= EXTENDED_ARABIC_INDIC_ZERO
        ? EXTENDED_ARABIC_INDIC_ZERO
        : ARABIC_INDIC_ZERO;
    return String(code - offset);
  });
}

/**
 * Normalizes an Egyptian mobile number to canonical E.164 (`+201XXXXXXXXX`).
 * Supports `010`, `011`, `012`, and `015` prefixes in local or international form,
 * including Arabic-Indic numerals and common formatting punctuation.
 */
export function normalizeEgyptianPhone(input: string): string {
  const cleaned = toAsciiDigits(input).replace(/[\s\-().]/g, '');
  const match = EGYPTIAN_MOBILE_PATTERN.exec(cleaned);
  if (!match) {
    throw new Error(`Invalid Egyptian mobile number: "${input}"`);
  }
  return `+20${match[1]}`;
}

/**
 * Returns whether the input is a valid Egyptian mobile number.
 */
export function isValidEgyptianPhone(input: string): boolean {
  try {
    normalizeEgyptianPhone(input);
    return true;
  } catch {
    return false;
  }
}

/**
 * Formats any valid Egyptian mobile number into 11-digit local notation (`01XXXXXXXXX`).
 */
export function formatEgyptianPhoneLocal(input: string): string {
  const e164 = normalizeEgyptianPhone(input);
  return `0${e164.slice(3)}`;
}

/**
 * Zod schema validating an Egyptian mobile number and normalizing it to E.164 (`+201XXXXXXXXX`).
 */
export const egyptianPhoneSchema = z.string().transform((value, ctx) => {
  try {
    return normalizeEgyptianPhone(value);
  } catch {
    ctx.addIssue({
      code: 'custom',
      message: 'Invalid Egyptian mobile number',
    });
    return z.NEVER;
  }
});
