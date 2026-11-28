import { describe, expect, it } from 'vitest';
import {
  databaseStatusSchema,
  healthResponseSchema,
  healthStatusSchema,
} from './health.js';

describe('Health contract schema', () => {
  it('accepts valid ok/up and degraded/down health responses', () => {
    const okPayload = healthResponseSchema.parse({
      status: 'ok',
      database: 'up',
      timestamp: '2026-11-26T12:00:00.000Z',
    });
    expect(okPayload).toEqual({
      status: 'ok',
      database: 'up',
      timestamp: '2026-11-26T12:00:00.000Z',
    });

    const degradedPayload = healthResponseSchema.parse({
      status: 'degraded',
      database: 'down',
      timestamp: '2026-11-26T12:00:00.000Z',
    });
    expect(degradedPayload.status).toBe('degraded');
    expect(degradedPayload.database).toBe('down');
  });

  it('rejects invalid statuses or non-ISO timestamps', () => {
    expect(healthStatusSchema.safeParse('healthy').success).toBe(false);
    expect(databaseStatusSchema.safeParse('offline').success).toBe(false);
    expect(
      healthResponseSchema.safeParse({
        status: 'ok',
        database: 'up',
        timestamp: 'not-a-date',
      }).success,
    ).toBe(false);
  });
});
