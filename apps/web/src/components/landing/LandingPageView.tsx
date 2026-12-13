import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ThemeToggle } from '@/components/shell/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { cn } from '@/lib/utils';
import { GlossaryRail } from './GlossaryRail';

interface LandingPageViewProps {
  messages: AppMessages;
  authSlot?: ReactNode;
  healthSlot: ReactNode;
}

const brandEmblem = (
  <svg
    viewBox="0 0 36 36"
    width="36"
    height="36"
    aria-hidden="true"
    className="h-9 w-9 shrink-0 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)]"
  >
    <polygon points="7,10 29,7 29,15 7,18" fill="var(--color-cyan-accent)" />
    <path
      d="M27 23 L17 23 L11 28 L11 19"
      fill="none"
      stroke="var(--color-cyan-accent)"
      strokeWidth="3.5"
      strokeLinecap="square"
      strokeLinejoin="miter"
    />
    <rect x="23" y="21" width="6" height="6" fill="var(--color-on-flare)" />
  </svg>
);

export function LandingPageView({
  messages,
  authSlot,
  healthSlot,
}: LandingPageViewProps): React.JSX.Element {
  return (
    <div className="min-h-dvh bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <header className="border-b-2 border-[var(--color-border)] bg-[var(--color-canvas)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <a
              href="#top"
              className="inline-flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-ink)]"
            >
              {brandEmblem}
              <div className="flex flex-col">
                <span className="text-2xl font-black leading-none">
                  {messages.brand.name}{' '}
                  <span className="text-[var(--color-flare-text)]">{'//'}</span>
                </span>
                <span className="mt-1 text-xs font-bold">
                  {messages.brand.tagline}
                </span>
              </div>
            </a>

            <div className="flex flex-wrap items-center justify-end gap-2 md:hidden">
              <ThemeToggle copy={messages.theme} />
              <Badge variant="ink" dir="ltr" className="tabular-telemetry">
                {messages.nav.statusBadge}
              </Badge>
            </div>
          </div>

          <nav
            aria-label={messages.nav.homeLabel}
            className="flex flex-wrap items-center gap-2.5 border-t border-[var(--color-border)] pt-2.5 text-xs font-extrabold sm:gap-4 sm:text-sm md:border-t-0 md:pt-0"
          >
            <a
              href="#account-session"
              className="whitespace-nowrap underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-ink)]"
            >
              {messages.nav.accountLabel}
            </a>
            <span aria-hidden="true" className="text-[var(--color-flare-text)]">
              {'//'}
            </span>
            <a
              href="#grades"
              className="whitespace-nowrap underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-ink)]"
            >
              {messages.nav.tracksLabel}
            </a>
            <span aria-hidden="true" className="text-[var(--color-flare-text)]">
              {'//'}
            </span>
            <a
              href="#structure"
              className="whitespace-nowrap underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-ink)]"
            >
              {messages.nav.structureLabel}
            </a>
            <span aria-hidden="true" className="text-[var(--color-flare-text)]">
              {'//'}
            </span>
            <a
              href="#system-health"
              className="whitespace-nowrap underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-ink)]"
            >
              {messages.nav.healthLabel}
            </a>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <ThemeToggle copy={messages.theme} />
            <Badge variant="ink" dir="ltr" className="tabular-telemetry">
              {messages.nav.statusBadge}
            </Badge>
          </div>
        </div>
      </header>

      <main
        id="top"
        className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
      >
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            <section aria-labelledby="hero-heading">
              <div className="-rotate-[1deg] border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-5 py-6 sm:px-8 sm:py-7">
                <h1
                  id="hero-heading"
                  className="text-balance text-[1.85rem] font-black leading-[1.3] text-[var(--color-cyan-display)] sm:text-4xl lg:text-[2.75rem]"
                >
                  {messages.hero.headline}
                </h1>
              </div>

              <p className="mt-6 max-w-[65ch] font-body text-base font-bold leading-relaxed sm:text-lg">
                {messages.hero.subheadline}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="#system-health"
                  className={cn(
                    buttonVariants({ variant: 'default', size: 'lg' }),
                  )}
                >
                  <span>{messages.hero.primaryCta}</span>
                  <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href="#structure"
                  className={cn(
                    buttonVariants({ variant: 'outline', size: 'lg' }),
                  )}
                >
                  {messages.hero.secondaryCta}
                </a>
              </div>
            </section>

            <section
              id="grades"
              aria-labelledby="grades-heading"
              className="border-t-2 border-[var(--color-border)] pt-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2
                  id="grades-heading"
                  className="text-xl font-black sm:text-2xl"
                >
                  {'// '}
                  {messages.catalogPreview.sectionTitle}
                </h2>
                <p className="max-w-[55ch] font-body text-sm font-bold">
                  {messages.catalogPreview.sectionSubtitle}
                </p>
              </div>

              <div className="mt-5 grid grid-cols-1 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] sm:grid-cols-3">
                {messages.catalogPreview.grades.map((grade, index) => (
                  <article
                    key={grade.label}
                    className={cn(
                      'p-4 sm:p-5',
                      index > 0
                        ? 'border-t-2 border-[var(--color-border)] sm:border-t-0 sm:border-s-2'
                        : '',
                    )}
                  >
                    <h3 className="text-lg font-black">{grade.label}</h3>
                    <p className="mt-2 inline-block border border-[var(--color-border)] bg-[var(--color-flare-action)] px-2 py-1 text-xs font-extrabold leading-snug text-[var(--color-on-flare)]">
                      {grade.tracks}
                    </p>
                    <p className="mt-3 font-body text-sm font-bold leading-relaxed">
                      {grade.summary}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          </div>

          <aside className="space-y-6 lg:col-span-5 lg:border-s-2 lg:border-[var(--color-border)] lg:ps-8">
            {authSlot}
            <GlossaryRail glossary={messages.glossary} />
            {healthSlot}
          </aside>
        </div>

        <section
          id="structure"
          aria-labelledby="structure-heading"
          className="mt-12 border-t-2 border-[var(--color-border)] pt-10"
        >
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-6 text-[var(--color-cyan-display)] lg:col-span-4">
              <h2
                id="structure-heading"
                className="text-2xl font-black leading-snug sm:text-3xl"
              >
                {'// '}
                {messages.capabilities.sectionTitle}
              </h2>
              <p className="mt-3 font-body text-base font-bold leading-relaxed">
                {messages.capabilities.sectionSubtitle}
              </p>
            </div>

            <div className="divide-y-2 divide-[var(--color-border)] border-t-2 border-b-2 border-[var(--color-border)] lg:col-span-8">
              {messages.capabilities.items.map((item) => (
                <article
                  key={item.term}
                  className="grid grid-cols-1 gap-3 py-5 sm:grid-cols-12 sm:items-baseline sm:gap-6"
                >
                  <div className="order-2 sm:order-1 sm:col-span-4">
                    <Badge variant="flare">{item.term}</Badge>
                  </div>
                  <div className="order-1 sm:order-2 sm:col-span-8">
                    <h3 className="text-lg font-black leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 max-w-[65ch] font-body text-sm font-bold leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-12 border-t-2 border-[var(--color-border)] bg-[var(--color-surface-inverted)] text-[var(--color-on-inverted)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm font-bold sm:px-6 lg:px-8">
          <p>{messages.footer.note}</p>
          <p className="text-[var(--color-flare-action)]">
            {'// '}
            {messages.footer.contractNote}
          </p>
        </div>
      </footer>
    </div>
  );
}
