import { describe, expect, it } from 'vitest';
import {
  egpToPiasters,
  formatEgpFromPiasters,
  nonNegativePiastersSchema,
  PIASTERS_PER_EGP,
  piastersSchema,
  piastersToEgp,
} from './money.js';

describe('EGP piaster helpers', () => {
  it('defines PIASTERS_PER_EGP as 100', () => {
    expect(PIASTERS_PER_EGP).toBe(100);
  });

  describe('egpToPiasters', () => {
    it.each([
      [0, 0],
      [-0, 0],
      [10, 1000],
      [19.99, 1999],
      [0.1 + 0.2, 30],
      [123.45, 12345],
      [-2.5, -250],
    ])('converts %s EGP to %s piasters', (egp, expectedPiasters) => {
      const result = egpToPiasters(egp);
      expect(result).toBe(expectedPiasters);
      expect(Object.is(result, -0)).toBe(false);
    });

    it.each([
      [Number.NaN, 'NaN'],
      [Number.POSITIVE_INFINITY, '+Infinity'],
      [Number.NEGATIVE_INFINITY, '-Infinity'],
      [10.005, 'half piaster'],
      [10.001, 'tenth of a piaster'],
      [Number.MAX_SAFE_INTEGER, 'overflows safe integer piasters'],
    ])('rejects %s (%s)', (egp) => {
      expect(() => egpToPiasters(egp)).toThrow();
    });
  });

  describe('piastersToEgp', () => {
    it('converts integer piasters to EGP', () => {
      expect(piastersToEgp(0)).toBe(0);
      expect(piastersToEgp(1000)).toBe(10);
      expect(piastersToEgp(1999)).toBe(19.99);
      expect(piastersToEgp(-250)).toBe(-2.5);
    });

    it.each([
      10.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
    ])('rejects non-safe-integer piasters: %s', (value) => {
      expect(() => piastersToEgp(value)).toThrow();
    });
  });

  describe('formatEgpFromPiasters', () => {
    it('formats piasters with default ar-EG currency suffix', () => {
      expect(formatEgpFromPiasters(0)).toBe('0.00 ج.م');
      expect(formatEgpFromPiasters(1000)).toBe('10.00 ج.م');
      expect(formatEgpFromPiasters(1905)).toBe('19.05 ج.م');
      expect(formatEgpFromPiasters(-250)).toBe('-2.50 ج.م');
      expect(formatEgpFromPiasters(-5)).toBe('-0.05 ج.م');
    });

    it('supports en-EG locale and omitting the currency label', () => {
      expect(formatEgpFromPiasters(1000, { locale: 'en-EG' })).toBe(
        '10.00 EGP',
      );
      expect(formatEgpFromPiasters(1000, { includeCurrency: false })).toBe(
        '10.00',
      );
      expect(
        formatEgpFromPiasters(-250, {
          locale: 'en-EG',
          includeCurrency: false,
        }),
      ).toBe('-2.50');
    });

    it('rejects non-safe-integer values', () => {
      expect(() => formatEgpFromPiasters(12.5)).toThrow();
      expect(() => formatEgpFromPiasters(Number.NaN)).toThrow();
    });
  });

  describe('Zod piaster schemas', () => {
    it('piastersSchema accepts safe integers (including negative) and rejects floats', () => {
      expect(piastersSchema.parse(1000)).toBe(1000);
      expect(piastersSchema.parse(-250)).toBe(-250);
      expect(piastersSchema.safeParse(10.5).success).toBe(false);
      expect(piastersSchema.safeParse(Number.NaN).success).toBe(false);
    });

    it('nonNegativePiastersSchema accepts 0 and positive integers and rejects negative numbers', () => {
      expect(nonNegativePiastersSchema.parse(0)).toBe(0);
      expect(nonNegativePiastersSchema.parse(5000)).toBe(5000);
      expect(nonNegativePiastersSchema.safeParse(-1).success).toBe(false);
      expect(nonNegativePiastersSchema.safeParse(10.5).success).toBe(false);
    });
  });
});
