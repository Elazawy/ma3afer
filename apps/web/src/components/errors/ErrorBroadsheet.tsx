import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';

interface ErrorBroadsheetProps {
  code: string;
  badge: string;
  title: string;
  description: string;
  actions: ReactNode;
}

export function ErrorBroadsheet({
  code,
  badge,
  title,
  description,
  actions,
}: ErrorBroadsheetProps): React.JSX.Element {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--color-canvas)] px-4 py-10 text-[var(--color-ink)] sm:px-6 lg:px-8">
      <section className="w-full max-w-2xl border-2 border-[var(--color-border)] bg-[var(--color-canvas)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-5 py-4 text-[var(--color-cyan-display)]">
          <span
            dir="ltr"
            className="tabular-telemetry font-mono text-xl font-black"
          >
            {`// ${code}`}
          </span>
          <Badge variant="ink">{badge}</Badge>
        </div>

        <div className="px-5 py-6 sm:px-8 sm:py-8">
          <h1 className="text-2xl font-black leading-snug sm:text-3xl">
            {title}
          </h1>
          <p className="mt-3 max-w-[60ch] font-body text-base font-bold leading-relaxed">
            {description}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {actions}
          </div>
        </div>
      </section>
    </main>
  );
}
