import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ErrorBroadsheet } from '@/components/errors/ErrorBroadsheet';
import { buttonVariants } from '@/components/ui/button';
import { DEFAULT_LOCALE, getMessages } from '@/i18n';
import { cn } from '@/lib/utils';

export default function NotFound(): React.JSX.Element {
  const messages = getMessages(DEFAULT_LOCALE);
  const copy = messages.errors.notFound;

  return (
    <ErrorBroadsheet
      code={copy.code}
      badge={copy.badge}
      title={copy.title}
      description={copy.description}
      actions={
        <Link
          href="/"
          className={cn(buttonVariants({ variant: 'default', size: 'lg' }))}
        >
          <span>{copy.backHomeCta}</span>
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
        </Link>
      }
    />
  );
}
