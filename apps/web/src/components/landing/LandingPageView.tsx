import type { ReactNode } from 'react';
import Image from 'next/image';
import { Plus } from 'lucide-react';
import type { AppMessages } from '@/i18n';
import { GlossaryRail } from './GlossaryRail';
import { GradePicker, LandingHeader, LessonPreview } from './LandingControls';
import studentPhoto from './images/student.webp';
import styles from './Landing.module.css';

interface LandingPageViewProps {
  messages: AppMessages;
  authSlot: ReactNode;
  healthSlot: ReactNode;
}

export function LandingPageView({
  messages,
  authSlot,
  healthSlot,
}: LandingPageViewProps) {
  const { hero, capabilities } = messages;
  return (
    <>
      <LandingHeader
        brand={messages.brand.name}
        nav={messages.nav}
        theme={messages.theme}
      />
      <main className={styles.main}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.photo}>
            <Image
              alt=""
              src={studentPhoto}
              fill
              preload
              sizes="(max-width: 767px) 100vw, 60vw"
              className="object-cover"
            />
          </div>
          <div className={styles.intro}>
            <h1 id="hero-title">
              {hero.headline}{' '}
              <span className="block text-brand">{hero.brandLine}</span>
            </h1>
            <p className={styles.tagline}>{hero.subheadline}</p>
            <GradePicker
              label={hero.gradeLabel}
              grades={messages.catalogPreview.grades}
            />
            {authSlot}
          </div>
        </section>
        <section
          className={styles.guide}
          id="how"
          aria-labelledby="guide-heading"
        >
          <h2 id="guide-heading" className="studio-title">
            {capabilities.sectionTitle}
          </h2>
          <LessonPreview copy={messages.preview} />
          <div className="col-span-full mt-2 divide-y divide-line border-y border-line">
            {capabilities.items.map((item) => (
              <details key={item.term} className="group">
                <summary className="flex list-none items-center justify-between gap-5 py-5 font-semibold leading-loose hover:text-accent md:text-lg">
                  {item.title}
                  <Plus
                    aria-hidden="true"
                    className="size-5 shrink-0 text-accent group-open:rotate-45"
                  />
                </summary>
                <p className="max-w-3xl pb-6 text-base leading-loose text-muted">
                  {item.description}
                </p>
              </details>
            ))}
          </div>
        </section>
        <GlossaryRail glossary={messages.glossary} />
      </main>
      <footer className="border-t border-line bg-subtle">
        <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-6 px-[5%] py-8 text-sm text-muted">
          <p className="py-3">{messages.footer.note}</p>
          {healthSlot}
        </div>
      </footer>
    </>
  );
}
