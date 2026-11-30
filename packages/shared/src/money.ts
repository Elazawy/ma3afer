import { z } from 'zod';

export type Piasters = number & { readonly __brand: 'Piasters' };

export const PIASTERS_PER_EGP = 100;

function assertSafeIntegerPiasters(piasters: number): void {
  if (!Number.isSafeInteger(piasters)) {
    throw new Error(`Piasters must be a safe integer, received: ${piasters}`);
  }
}

/**
 * Validates that a numeric value is a safe integer and brands it as `Piasters`.
 */
export function asPiasters(value: number): Piasters {
  assertSafeIntegerPiasters(value);
  return (value === 0 ? 0 : value) as Piasters;
}

/**
 * Converts an EGP amount to integer piasters, rejecting non-finite numbers,
 * safe-integer overflow, and sub-piaster precision.
 */
export function egpToPiasters(egp: number): Piasters {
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
  return asPiasters(rounded);
}

/**
 * Converts integer piasters to EGP.
 */
export function piastersToEgp(piasters: Piasters): number {
  assertSafeIntegerPiasters(piasters);
  return piasters === 0 ? 0 : piasters / PIASTERS_PER_EGP;
}

/**
 * Zod schema validating integer piasters within the JavaScript safe integer range.
 */
export const piastersSchema = z.int().transform(asPiasters);

/**
 * Zod schema validating non-negative integer piasters.
 */
export const nonNegativePiastersSchema = z.int().min(0).transform(asPiasters);
