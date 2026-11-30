import { describe, expect, it } from 'vitest';
import {
  asPiasters,
  egpToPiasters,
  nonNegativePiastersSchema,
  piastersSchema,
  piastersToEgp,
  type Piasters,
} from './money.js';

describe('EGP piaster helpers', () => {
  describe('asPiasters', () => {
    it('accepts safe integers and normalizes -0 to 0', () => {
      expect(asPiasters(0)).toBe(0);
      expect(asPiasters(1000)).toBe(1000);
      expect(asPiasters(-250)).toBe(-250);
      expect(Object.is(asPiasters(-0), -0)).toBe(false);
    });

    it.each([
      10.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
    ])('rejects non-safe-integer value: %s', (value) => {
      expect(() => asPiasters(value)).toThrow();
    });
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
      expect(piastersToEgp(asPiasters(0))).toBe(0);
      expect(piastersToEgp(asPiasters(1000))).toBe(10);
      expect(piastersToEgp(asPiasters(1999))).toBe(19.99);
      expect(piastersToEgp(asPiasters(-250))).toBe(-2.5);
    });

    it.each([
      10.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
    ])('rejects non-safe-integer piasters: %s', (value) => {
      expect(() => piastersToEgp(value as Piasters)).toThrow();
    });
  });

  describe('Zod piaster schemas', () => {
    it('piastersSchema parses safe integers as Piasters and rejects floats', () => {
      const positive: Piasters = piastersSchema.parse(1000);
      const negative: Piasters = piastersSchema.parse(-250);
      expect(positive).toBe(1000);
      expect(negative).toBe(-250);
      expect(piastersSchema.safeParse(10.5).success).toBe(false);
      expect(piastersSchema.safeParse(Number.NaN).success).toBe(false);
    });

    it('nonNegativePiastersSchema parses 0 and positive integers as Piasters and rejects negative numbers', () => {
      const zero: Piasters = nonNegativePiastersSchema.parse(0);
      const positive: Piasters = nonNegativePiastersSchema.parse(5000);
      expect(zero).toBe(0);
      expect(positive).toBe(5000);
      expect(nonNegativePiastersSchema.safeParse(-1).success).toBe(false);
      expect(nonNegativePiastersSchema.safeParse(10.5).success).toBe(false);
    });
  });
});
