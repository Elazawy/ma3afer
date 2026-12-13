import { PWA_LIGHT_THEME_COLOR } from '@/lib/theme';
import type { MetadataRoute } from 'next';
import { DEFAULT_LOCALE, getLocaleDirection, getMessages } from '@/i18n';

export const PWA_THEME_COLOR = PWA_LIGHT_THEME_COLOR;
export const PWA_BACKGROUND_COLOR = '#FFFFFF';

export default function manifest(): MetadataRoute.Manifest {
  const messages = getMessages(DEFAULT_LOCALE);

  return {
    name: messages.manifest.name,
    short_name: messages.manifest.shortName,
    description: messages.manifest.description,
    lang: DEFAULT_LOCALE,
    dir: getLocaleDirection(DEFAULT_LOCALE),
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: PWA_BACKGROUND_COLOR,
    theme_color: PWA_THEME_COLOR,
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
