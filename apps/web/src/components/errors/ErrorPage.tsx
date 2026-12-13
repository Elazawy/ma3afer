import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';

interface ErrorPageProps {
  code: string;
  badge: string;
  title: string;
  description: string;
  actions: ReactNode;
}

export function ErrorPage({
  code,
  badge,
  title,
  description,
  actions,
}: ErrorPageProps): React.JSX.Element {
  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-12">
      <section className="w-full max-w-xl">
        <div className="flex items-center gap-5">
          <span
            dir="ltr"
            className="text-7xl font-black tabular-nums text-brand"
          >
            {code}
          </span>
          <Badge variant="accent">{badge}</Badge>
        </div>
        <h1 className="studio-title mt-8 text-3xl font-extrabold sm:text-4xl">
          {title}
        </h1>
        <p className="my-7 text-lg leading-loose text-muted">{description}</p>
        <div className="flex flex-wrap items-center gap-3">{actions}</div>
      </section>
    </main>
  );
}
