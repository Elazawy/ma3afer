'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, Pause, Play, RotateCcw, X } from 'lucide-react';
import { ThemeToggle } from '@/components/shell/ThemeToggle';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import previewPhoto from './images/preview.webp';
import styles from './Landing.module.css';

export function LandingHeader({
  brand,
  nav,
  theme,
}: {
  brand: string;
  nav: AppMessages['nav'];
  theme: AppMessages['theme'];
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <header
      className="relative z-10 border-b border-line bg-canvas"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div className={styles.bar}>
        <Link href="/" className="wordmark" aria-label={nav.homeLabel}>
          {brand}
        </Link>
        <div className={styles.actions}>
          <ThemeToggle copy={theme} />
          <a href="#account-session" className={styles.login}>
            {nav.accountLabel}
          </a>
          <button
            type="button"
            className="grid size-11 place-content-center md:hidden"
            ref={trigger}
            aria-label={nav.menuLabel}
            aria-expanded={open}
            aria-controls="main-links"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
        <nav
          id="main-links"
          className={styles.links}
          data-open={open}
          onClick={() => setOpen(false)}
        >
          <Link href="/catalog">{nav.catalogLabel}</Link>
          <a href="#grade">
            {nav.tracksLabel}
            <ChevronDown aria-hidden="true" size={20} />
          </a>
          <a href="#how">{nav.structureLabel}</a>
          <a href="#account-session">{nav.accountLabel}</a>
        </nav>
      </div>
    </header>
  );
}

export function GradePicker({
  label,
  grades,
}: {
  label: string;
  grades: AppMessages['catalogPreview']['grades'];
}) {
  const [grade, setGrade] = useState('');
  const current = grades.find((item) => item.label === grade);
  return (
    <div className={styles.grade}>
      <label htmlFor="grade">{label}</label>
      <div className="relative">
        <select
          id="grade"
          value={grade}
          onChange={(event) => setGrade(event.target.value)}
          className="w-full appearance-none bg-canvas text-ink"
        >
          <option value="">{label}</option>
          {grades.map((item) => (
            <option key={item.label}>{item.label}</option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute end-5 top-1/2 -translate-y-1/2"
        />
      </div>
      <div aria-live="polite">
        {current && (
          <div className="mt-3 space-y-1 text-sm leading-relaxed">
            <p className="font-semibold">{current.tracks}</p>
            <p className="text-muted">{current.summary}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function LessonPreview({ copy }: { copy: AppMessages['preview'] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const finished = step === copy.steps.length - 1;
  useEffect(() => {
    if (!playing || finished) return;
    const timer = window.setTimeout(() => setStep((index) => index + 1), 5000);
    return () => window.clearTimeout(timer);
  }, [playing, step, finished]);
  const currentStep = copy.steps[step];
  if (!currentStep) return null;

  return (
    <>
      <button
        type="button"
        className={styles.preview}
        aria-haspopup="dialog"
        onClick={() => {
          setStep(0);
          setPlaying(true);
          dialog.current?.showModal();
        }}
      >
        <Image
          src={previewPhoto}
          alt=""
          fill
          sizes="(max-width: 767px) 100vw, 38vw"
          className="object-cover"
        />
        <span className={styles.play}>
          <Play aria-hidden="true" fill="currentColor" />
        </span>
        <span className="absolute start-3 bottom-2 rounded-full bg-black/70 px-4 py-1.5 text-sm font-semibold md:text-base">
          {copy.title}
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="lesson-title"
        className="m-auto w-[92%] max-w-xl rounded-3xl bg-canvas p-5 text-ink backdrop:bg-black/60 md:p-8"
        onClose={() => setPlaying(false)}
      >
        <div className="flex items-center justify-between gap-4">
          <h3 id="lesson-title" className="font-bold">
            {copy.lesson}
          </h3>
          <button
            type="button"
            className="grid size-11 shrink-0 place-content-center rounded-full hover:bg-subtle"
            aria-label={copy.close}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div
          aria-live="polite"
          className="my-5 grid min-h-52 content-center gap-6 rounded-xl bg-subtle p-5 text-center"
        >
          <bdi dir="auto" className="text-3xl font-bold text-accent">
            {currentStep.equation}
          </bdi>
          <p className="leading-loose">{currentStep.explanation}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-2">
            {copy.steps.map(({ equation }, index) => (
              <button
                key={equation}
                type="button"
                dir="ltr"
                className="grid size-11 place-content-center rounded-full border border-line aria-[current=step]:border-accent aria-[current=step]:bg-tint aria-[current=step]:text-accent"
                aria-label={equation}
                aria-current={index === step ? 'step' : undefined}
                onClick={() => setStep(index)}
              >
                {index + 1}
              </button>
            ))}
          </div>
          <Button
            onClick={() => {
              if (finished) {
                setStep(0);
                setPlaying(true);
              } else setPlaying(!playing);
            }}
          >
            {finished ? <RotateCcw /> : playing ? <Pause /> : <Play />}
            {finished ? copy.replay : playing ? copy.pause : copy.play}
          </Button>
        </div>
      </dialog>
    </>
  );
}
