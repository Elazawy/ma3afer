import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { AppMessages } from '@/i18n';
import { ThemeToggle } from './ThemeToggle';

export function PublicHeader({ messages }: { messages: AppMessages }) {
  const copy = messages.publicCourse;
  return (
    <header className="border-b border-line bg-canvas">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-7 lg:px-10">
        <Link href="/" className="wordmark" aria-label={copy.homeLink}>
          {messages.brand.name}
        </Link>

        <nav
          aria-label={messages.nav.homeLabel}
          className="flex flex-wrap items-center gap-4 text-sm font-bold [&_a:hover]:text-accent"
        >
          <Link href="/catalog">{messages.nav.catalogLabel}</Link>
          <Link href="/" className="inline-flex items-center gap-2">
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.homeLink}</span>
          </Link>
        </nav>

        <ThemeToggle copy={messages.theme} />
      </div>
    </header>
  );
}
