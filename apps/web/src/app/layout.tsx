import type { Metadata, Viewport } from 'next';
import { DEFAULT_LOCALE, getLocaleDirection, getMessages } from '@/i18n';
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
  themeColor: PWA_THEME_COLOR,
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return (
    <html lang={DEFAULT_LOCALE} dir={getLocaleDirection(DEFAULT_LOCALE)}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
