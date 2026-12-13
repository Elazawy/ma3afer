'use client';

import { useState } from 'react';
import { ArrowDownLeft } from 'lucide-react';
import type { AppMessages } from '@/i18n';
import { cn } from '@/lib/utils';

interface GlossaryRailProps {
  glossary: AppMessages['glossary'];
}

export function GlossaryRail({
  glossary,
}: GlossaryRailProps): React.JSX.Element {
  const firstId = glossary.items[0]?.id ?? 'lecture';
  const [activeId, setActiveId] = useState<string>(firstId);
  const [visitedIds, setVisitedIds] = useState<ReadonlyArray<string>>([
    firstId,
  ]);

  const activeItem =
    glossary.items.find((item) => item.id === activeId) ?? glossary.items[0];

  function handleSelect(id: string): void {
    setActiveId(id);
    setVisitedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }

  return (
    <section
      aria-labelledby="glossary-heading"
      className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--color-border)] bg-[var(--color-surface-inverted)] px-4 py-3 text-[var(--color-on-inverted)]">
        <h2 id="glossary-heading" className="text-sm font-extrabold">
          {'// '}
          {glossary.sectionTitle}
        </h2>
        <span className="text-xs font-medium">{glossary.hint}</span>
      </div>

      <div
        role="tablist"
        aria-label={glossary.sectionTitle}
        className="divide-y-2 divide-[var(--color-border)]"
      >
        {glossary.items.map((item) => {
          const isActive = item.id === activeId;
          const isVisited = visitedIds.includes(item.id);

          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`glossary-panel-${item.id}`}
              id={`glossary-tab-${item.id}`}
              onClick={() => handleSelect(item.id)}
              className={cn(
                'flex w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-ink)]',
                isActive
                  ? 'bg-[var(--color-flare-slab)] text-[var(--color-cyan-display)]'
                  : 'bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-flare-action)] hover:text-[var(--color-on-flare)]',
              )}
            >
              <span
                className={cn(
                  'text-base font-extrabold',
                  !isActive && isVisited
                    ? 'underline decoration-[var(--color-flare-text)] decoration-2 underline-offset-4'
                    : '',
                )}
              >
                {item.term}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                {isActive ? glossary.activeLabel : null}
                <span
                  aria-hidden="true"
                  className={cn(
                    'inline-flex shrink-0 transition-transform duration-150 motion-reduce:transition-none',
                    isActive ? 'rotate-45' : '',
                  )}
                >
                  <ArrowDownLeft className="h-4 w-4" />
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {activeItem !== undefined ? (
        <div
          key={activeItem.id}
          role="tabpanel"
          id={`glossary-panel-${activeItem.id}`}
          aria-labelledby={`glossary-tab-${activeItem.id}`}
          className="duotone-channel-swap border-t-2 border-[var(--color-border)] bg-[var(--color-flare-action)] px-4 py-4 text-[var(--color-on-flare)]"
        >
          <p className="text-sm font-extrabold">{activeItem.title}</p>
          <p className="mt-1.5 font-body text-sm leading-relaxed">
            {activeItem.definition}
          </p>
        </div>
      ) : null}
    </section>
  );
}
