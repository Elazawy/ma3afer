import { describe, expect, it } from 'vitest';
import {
  MAX_COMMISSION_RATE_BPS,
  formatCommissionRateBps,
  parsePercentInputToBps,
  platformCommissionSettingsSchema,
  setGlobalCommissionSchema,
  setTeacherCommissionSchema,
  teacherPlatformCommissionResponseSchema,
} from './platform-commission.js';

describe('formatCommissionRateBps', () => {
  it('formats whole and fractional basis points without float drift', () => {
    expect(MAX_COMMISSION_RATE_BPS).toBe(10_000);
    expect(formatCommissionRateBps(0)).toBe('0');
    expect(formatCommissionRateBps(1)).toBe('0.01');
    expect(formatCommissionRateBps(10)).toBe('0.1');
    expect(formatCommissionRateBps(500)).toBe('5');
    expect(formatCommissionRateBps(1000)).toBe('10');
    expect(formatCommissionRateBps(1250)).toBe('12.5');
    expect(formatCommissionRateBps(1234)).toBe('12.34');
    expect(formatCommissionRateBps(9999)).toBe('99.99');
    expect(formatCommissionRateBps(10000)).toBe('100');
  });

  it('throws on out-of-range or non-integer basis points', () => {
    expect(() => formatCommissionRateBps(-1)).toThrow();
    expect(() => formatCommissionRateBps(10001)).toThrow();
    expect(() => formatCommissionRateBps(12.5)).toThrow();
    expect(() => formatCommissionRateBps(Number.NaN)).toThrow();
  });
});

describe('parsePercentInputToBps', () => {
  it('parses ASCII and Arabic-Indic percentages from 0% through 100% into whole basis points', () => {
    expect(parsePercentInputToBps('0')).toEqual({ ok: true, bps: 0 });
    expect(parsePercentInputToBps('0.00')).toEqual({ ok: true, bps: 0 });
    expect(parsePercentInputToBps('٠')).toEqual({ ok: true, bps: 0 });
    expect(parsePercentInputToBps('٠٫٠٠')).toEqual({ ok: true, bps: 0 });
    expect(parsePercentInputToBps('0.01')).toEqual({ ok: true, bps: 1 });
    expect(parsePercentInputToBps('12.5')).toEqual({ ok: true, bps: 1250 });
    expect(parsePercentInputToBps(' ١٢٫٣٤ ')).toEqual({ ok: true, bps: 1234 });
    expect(parsePercentInputToBps('100')).toEqual({ ok: true, bps: 10000 });
    expect(parsePercentInputToBps('100.00')).toEqual({ ok: true, bps: 10000 });
  });

  it('rejects empty, out-of-range, sub-basis-point, and malformed inputs', () => {
    expect(parsePercentInputToBps('')).toEqual({ ok: false, reason: 'empty' });
    expect(parsePercentInputToBps('   ')).toEqual({
      ok: false,
      reason: 'empty',
    });

    expect(parsePercentInputToBps('-0.01')).toEqual({
      ok: false,
      reason: 'out_of_range',
    });
    expect(parsePercentInputToBps('-1')).toEqual({
      ok: false,
      reason: 'out_of_range',
    });
    expect(parsePercentInputToBps('100.01')).toEqual({
      ok: false,
      reason: 'out_of_range',
    });
    expect(parsePercentInputToBps('9999')).toEqual({
      ok: false,
      reason: 'out_of_range',
    });

    expect(parsePercentInputToBps('0.001')).toEqual({
      ok: false,
      reason: 'sub_bps',
    });
    expect(parsePercentInputToBps('12.345')).toEqual({
      ok: false,
      reason: 'sub_bps',
    });
    expect(parsePercentInputToBps('10.000')).toEqual({
      ok: false,
      reason: 'sub_bps',
    });

    expect(parsePercentInputToBps('.5')).toEqual({
      ok: false,
      reason: 'invalid_format',
    });
    expect(parsePercentInputToBps('10.')).toEqual({
      ok: false,
      reason: 'invalid_format',
    });
    expect(parsePercentInputToBps('10%')).toEqual({
      ok: false,
      reason: 'invalid_format',
    });
    expect(parsePercentInputToBps('abc')).toEqual({
      ok: false,
      reason: 'invalid_format',
    });
  });
});

describe('platform commission Zod schemas', () => {
  it('validates setGlobalCommissionSchema strictly', () => {
    for (const valid of [0, 1, 1000, 10000]) {
      expect(
        setGlobalCommissionSchema.safeParse({ commissionRateBps: valid })
          .success,
      ).toBe(true);
    }

    for (const invalid of [
      { commissionRateBps: -1 },
      { commissionRateBps: 10001 },
      { commissionRateBps: 12.5 },
      { commissionRateBps: '1000' },
      { commissionRateBps: null },
      {},
      { commissionRateBps: 1000, extra: true },
    ]) {
      expect(setGlobalCommissionSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it('validates setTeacherCommissionSchema strictly and distinguishes 0 from null', () => {
    expect(setTeacherCommissionSchema.parse({ commissionRateBps: 0 })).toEqual({
      commissionRateBps: 0,
    });
    expect(
      setTeacherCommissionSchema.parse({ commissionRateBps: 1250 }),
    ).toEqual({ commissionRateBps: 1250 });
    expect(
      setTeacherCommissionSchema.parse({ commissionRateBps: 10000 }),
    ).toEqual({ commissionRateBps: 10000 });
    expect(
      setTeacherCommissionSchema.parse({ commissionRateBps: null }),
    ).toEqual({ commissionRateBps: null });

    for (const invalid of [
      {},
      { commissionRateBps: undefined },
      { commissionRateBps: -1 },
      { commissionRateBps: 10001 },
      { commissionRateBps: 12.5 },
      { commissionRateBps: '0' },
      { commissionRateBps: 0, extra: 1 },
    ]) {
      expect(setTeacherCommissionSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it('parses settings and teacher responses while distinguishing 0 override from null override', () => {
    const teacherA = {
      id: '70000000-0000-4000-8000-000000000001',
      displayName: 'أحمد محمود',
      email: 'a@example.com',
      overrideCommissionRateBps: 0,
      effectiveCommissionRateBps: 0,
    };
    const teacherB = {
      id: '70000000-0000-4000-8000-000000000002',
      displayName: null,
      email: 'b@example.com',
      overrideCommissionRateBps: null,
      effectiveCommissionRateBps: 1000,
    };

    const settings = platformCommissionSettingsSchema.parse({
      globalCommissionRateBps: 1000,
      teachers: [teacherA, teacherB],
    });
    expect(settings.teachers[0]?.overrideCommissionRateBps).toBe(0);
    expect(settings.teachers[1]?.overrideCommissionRateBps).toBeNull();

    const response = teacherPlatformCommissionResponseSchema.parse({
      globalCommissionRateBps: 1000,
      teacher: teacherA,
    });
    expect(response.teacher.overrideCommissionRateBps).toBe(0);
  });
});
