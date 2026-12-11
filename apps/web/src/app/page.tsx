import { Suspense } from 'react';
import { AuthSessionPanel } from '@/components/auth/AuthSessionPanel';
import { LandingPageView } from '@/components/landing/LandingPageView';
import {
  LiveSystemHealthPanel,
  SystemHealthPanelFallback,
} from '@/components/landing/SystemHealthPanel';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getBrowserApiBaseUrl } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default function HomePage(): React.JSX.Element {
  const locale = DEFAULT_LOCALE;
  const messages = getMessages(locale);
  const apiBaseUrl = getBrowserApiBaseUrl();

  return (
    <LandingPageView
      messages={messages}
      authSlot={
        <AuthSessionPanel
          copy={messages.auth}
          apiBaseUrl={apiBaseUrl}
          returnTo="/student"
        />
      }
      healthSlot={
        <Suspense
          fallback={<SystemHealthPanelFallback copy={messages.systemHealth} />}
        >
          <LiveSystemHealthPanel locale={locale} copy={messages.systemHealth} />
        </Suspense>
      }
    />
  );
}
