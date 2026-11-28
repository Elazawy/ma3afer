import { z } from 'zod';

export const PIASTERS_PER_EGP = 100;

export interface FormatEgpOptions {
  locale?: 'ar-EG' | 'en-EG';
  includeCurrency?: boolean;
}

function assertSafeIntegerPiasters(piasters: number): void {
  if (!Number.isSafeInteger(piasters)) {
    throw new Error(`Piasters must be a safe integer, received: ${piasters}`);
  }
}

/**
 * Converts an EGP amount to integer piasters, rejecting non-finite numbers,
 * safe-integer overflow, and sub-piaster precision.
 */
export function egpToPiasters(egp: number): number {
  if (!Number.isFinite(egp)) {
    throw new Error(`EGP amount must be finite, received: ${egp}`);
  }
  const scaled = egp * PIASTERS_PER_EGP;
  const rounded = Math.round(scaled);
  const tolerance = Math.max(1e-9, Math.abs(scaled) * 1e-12);
  if (Math.abs(scaled - rounded) > tolerance) {
    throw new Error(
      `EGP amount cannot have sub-piaster precision, received: ${egp}`,
    );
  }
  if (!Number.isSafeInteger(rounded)) {
    throw new Error(`EGP amount overflows safe integer piasters: ${egp}`);
  }
  return rounded === 0 ? 0 : rounded;
}

/**
 * Converts integer piasters to EGP.
 */
export function piastersToEgp(piasters: number): number {
  assertSafeIntegerPiasters(piasters);
  return piasters === 0 ? 0 : piasters / PIASTERS_PER_EGP;
}

/**
 * Formats integer piasters into an EGP display string using integer arithmetic.
 */
export function formatEgpFromPiasters(
  piasters: number,
  options: FormatEgpOptions = {},
): string {
  assertSafeIntegerPiasters(piasters);
  const { locale = 'ar-EG', includeCurrency = true } = options;
  const sign = piasters < 0 ? '-' : '';
  const absPiasters = Math.abs(piasters);
  const whole = Math.trunc(absPiasters / PIASTERS_PER_EGP);
  const remainder = absPiasters % PIASTERS_PER_EGP;
  const formattedAmount = `${sign}${whole}.${String(remainder).padStart(2, '0')}`;

  if (!includeCurrency) {
    return formattedAmount;
  }

  const suffix = locale === 'en-EG' ? 'EGP' : 'ج.م';
  return `${formattedAmount} ${suffix}`;
}

/**
 * Zod schema validating integer piasters within the JavaScript safe integer range.
 */
export const piastersSchema = z.int();

/**
 * Zod schema validating non-negative integer piasters.
 */
export const nonNegativePiastersSchema = z.int().min(0);
