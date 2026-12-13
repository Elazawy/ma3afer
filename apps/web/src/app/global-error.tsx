'use client';

import { ArrowLeft, RotateCcw } from 'lucide-react';
import { ErrorBroadsheet } from '@/components/errors/ErrorBroadsheet';
import { Button, buttonVariants } from '@/components/ui/button';
import { DEFAULT_LOCALE, getLocaleDirection, getMessages } from '@/i18n';
import { cn } from '@/lib/utils';
import './globals.css';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({
  reset,
}: GlobalErrorProps): React.JSX.Element {
  const locale = DEFAULT_LOCALE;
  const messages = getMessages(locale);
  const copy = messages.errors.globalError;

  return (
    <html
      lang={locale}
      dir={getLocaleDirection(locale)}
      suppressHydrationWarning
    >
      <body className="antialiased">
        <ErrorBroadsheet
          code={copy.code}
          badge={copy.badge}
          title={copy.title}
          description={copy.description}
          actions={
            <>
              <Button variant="default" size="lg" onClick={() => reset()}>
                <RotateCcw className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{copy.retryCta}</span>
              </Button>
              {/* Intentional full-document navigation for safe recovery when root layout errors */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'lg' }),
                )}
              >
                <span>{copy.backHomeCta}</span>
                <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
              </a>
            </>
          }
        />
      </body>
    </html>
  );
}
