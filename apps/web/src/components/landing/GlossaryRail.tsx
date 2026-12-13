'use client';

import { useState } from 'react';
import type { AppMessages } from '@/i18n';

export function GlossaryRail({
  glossary,
}: {
  glossary: AppMessages['glossary'];
}) {
  const [index, setIndex] = useState(0);
  const item = glossary.items[index];
  if (!item) return null;
  return (
    <section
      aria-labelledby="glossary-heading"
      className="mx-[5%] my-12 md:ms-[7.25%] md:me-[14.25%] md:my-20"
    >
      <h2
        id="glossary-heading"
        className="studio-title text-2xl font-extrabold md:text-4xl"
      >
        {glossary.sectionTitle}
      </h2>
      <div
        role="tablist"
        aria-label={glossary.hint}
        className="my-6 flex flex-wrap gap-2"
      >
        {glossary.items.map(({ id, term }, i) => (
          <button
            key={id}
            type="button"
            className="studio-tab"
            role="tab"
            aria-controls="glossary-definition"
            aria-selected={index === i}
            tabIndex={index === i ? 0 : -1}
            id={'term-' + id}
            onClick={() => setIndex(i)}
            onKeyDown={(event) => {
              const count = glossary.items.length;
              const targets: Record<string, number> = {
                ArrowLeft: (i + 1) % count,
                ArrowRight: (i + count - 1) % count,
                Home: 0,
                End: count - 1,
              };
              const target = targets[event.key];
              if (target === undefined || !glossary.items[target]) return;
              event.preventDefault();
              setIndex(target);
              document
                .getElementById('term-' + glossary.items[target].id)
                ?.focus();
            }}
          >
            {term}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="glossary-definition"
        aria-labelledby={'term-' + item.id}
        tabIndex={0}
      >
        <h3 className="font-bold">{item.title}</h3>
        <p className="mt-2 max-w-3xl leading-loose text-muted">
          {item.definition}
        </p>
      </div>
    </section>
  );
}
