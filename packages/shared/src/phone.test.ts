import { describe, expect, it } from 'vitest';
import {
  egyptianPhoneSchema,
  formatEgyptianPhoneLocal,
  isValidEgyptianPhone,
  normalizeEgyptianPhone,
} from './phone.js';

describe('Egyptian mobile phone helpers', () => {
  describe('normalizeEgyptianPhone', () => {
    it.each([
      ['01012345678', '+201012345678'],
      ['01198765432', '+201198765432'],
      ['01234567890', '+201234567890'],
      ['01555551234', '+201555551234'],
      ['+201012345678', '+201012345678'],
      ['201012345678', '+201012345678'],
      ['00201012345678', '+201012345678'],
      [' 010-1234-5678 ', '+201012345678'],
      ['(+20) 10.1234.5678', '+201012345678'],
      ['٠١٠١٢٣٤٥٦٧٨', '+201012345678'],
      ['+٢٠١١٩٨٧٦٥٤٣٢', '+201198765432'],
      ['۰۱۲۳۴۵۶۷۸۹۰', '+201234567890'],
    ])('normalizes %s to %s', (input, expected) => {
      expect(normalizeEgyptianPhone(input)).toBe(expected);
    });

    it.each([
      ['', 'empty string'],
      ['   ', 'whitespace only'],
      ['01312345678', 'invalid carrier prefix 013'],
      ['01412345678', 'invalid carrier prefix 014'],
      ['01612345678', 'invalid carrier prefix 016'],
      ['0223456789', 'Cairo landline'],
      ['0101234567', 'too short (10 local digits)'],
      ['010123456789', 'too long (12 local digits)'],
      ['+2001012345678', 'stray trunk 0 after +20'],
      ['0101234abcd', 'contains letters'],
      ['+14155552671', 'non-Egyptian country code'],
    ])('rejects %s (%s)', (input) => {
      expect(() => normalizeEgyptianPhone(input)).toThrow();
    });
  });

  describe('isValidEgyptianPhone', () => {
    it('returns true for valid Egyptian mobile numbers and false otherwise', () => {
      expect(isValidEgyptianPhone('01012345678')).toBe(true);
      expect(isValidEgyptianPhone('٠١٥٥٥٥٥١٢٣٤')).toBe(true);
      expect(isValidEgyptianPhone('+201234567890')).toBe(true);
      expect(isValidEgyptianPhone('01312345678')).toBe(false);
      expect(isValidEgyptianPhone('0223456789')).toBe(false);
    });
  });

  describe('formatEgyptianPhoneLocal', () => {
    it('formats valid numbers as 11-digit local Egyptian mobile format', () => {
      expect(formatEgyptianPhoneLocal('+201012345678')).toBe('01012345678');
      expect(formatEgyptianPhoneLocal('00201198765432')).toBe('01198765432');
      expect(formatEgyptianPhoneLocal('٠١٢-٣٤٥٦-٧٨٩٠')).toBe('01234567890');
    });

    it('throws for invalid numbers', () => {
      expect(() => formatEgyptianPhoneLocal('01312345678')).toThrow();
    });
  });

  describe('egyptianPhoneSchema', () => {
    it('parses and normalizes valid Egyptian mobile numbers to E.164', () => {
      expect(egyptianPhoneSchema.parse('٠١٠-١٢٣٤-٥٦٧٨')).toBe('+201012345678');
      expect(egyptianPhoneSchema.parse('01555551234')).toBe('+201555551234');
    });

    it('returns a validation failure for invalid Egyptian mobile numbers', () => {
      const result = egyptianPhoneSchema.safeParse('0223456789');
      expect(result.success).toBe(false);
    });
  });
});
