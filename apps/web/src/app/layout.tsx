import type { Metadata, Viewport } from 'next';
import { DEFAULT_LOCALE, getLocaleDirection, getMessages } from '@/i18n';
import { PWA_DARK_THEME_COLOR, THEME_INIT_SCRIPT } from '@/lib/theme';
import { PWA_THEME_COLOR } from './manifest';
import './globals.css';

const messages = getMessages(DEFAULT_LOCALE);

export const metadata: Metadata = {
  title: messages.metadata.title,
  description: messages.metadata.description,
  applicationName: messages.brand.name,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: messages.metadata.appleWebAppTitle,
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      {
        url: '/icons/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: PWA_THEME_COLOR },
    { media: '(prefers-color-scheme: dark)', color: PWA_DARK_THEME_COLOR },
  ],
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return (
    <html
      lang={DEFAULT_LOCALE}
      dir={getLocaleDirection(DEFAULT_LOCALE)}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
