import { Suspense } from 'react';
import { LandingPageView } from '@/components/landing/LandingPageView';
import {
  LiveSystemHealthPanel,
  SystemHealthPanelFallback,
} from '@/components/landing/SystemHealthPanel';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';

export const dynamic = 'force-dynamic';

export default function HomePage(): React.JSX.Element {
  const locale = DEFAULT_LOCALE;
  const messages = getMessages(locale);

  return (
    <LandingPageView
      messages={messages}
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
