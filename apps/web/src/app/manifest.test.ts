import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from './manifest';

describe('PWA manifest', () => {
  it('returns an Arabic RTL standalone PWA manifest sourced from i18n messages', () => {
    const result = manifest();

    expect(result.lang).toBe('ar');
    expect(result.dir).toBe('rtl');
    expect(result.display).toBe('standalone');
    expect(result.start_url).toBe('/');
    expect(result.scope).toBe('/');
    expect(result.name).toContain('معافر');
    expect(result.short_name).toBe('معافر');
    expect(result.description?.trim().length).toBeGreaterThan(10);
    expect(result.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          src: '/icons/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
        }),
        expect.objectContaining({
          src: '/icons/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
        }),
        expect.objectContaining({
          src: '/icons/icon-512-maskable.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        }),
      ]),
    );

    const publicDir = resolve(import.meta.dirname, '..', '..', 'public');
    for (const icon of result.icons ?? []) {
      const relative = icon.src.replace(/^\/+/, '');
      expect(
        existsSync(resolve(publicDir, relative)),
        `Missing PWA icon file on disk: public/${relative}`,
      ).toBe(true);
    }
  });
});
