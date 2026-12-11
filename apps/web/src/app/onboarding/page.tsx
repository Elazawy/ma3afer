import { OnboardingFlow } from '@/components/onboarding/OnboardingFlow';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { getBrowserApiBaseUrl } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default function OnboardingPage(): React.JSX.Element {
  const messages = getMessages(DEFAULT_LOCALE);
  const apiBaseUrl = getBrowserApiBaseUrl();

  return <OnboardingFlow messages={messages} apiBaseUrl={apiBaseUrl} />;
}
