'use client';

import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { AppMessages } from '@/i18n';
import { readActiveTheme, subscribeToTheme, toggleTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  copy: AppMessages['theme'];
  className?: string;
}

const getServerThemeSnapshot = (): 'light' => 'light';

export function ThemeToggle({
  copy,
  className,
}: ThemeToggleProps): React.JSX.Element {
  const theme = useSyncExternalStore(
    subscribeToTheme,
    readActiveTheme,
    getServerThemeSnapshot,
  );
  const isDark = theme === 'dark';

  const label = isDark ? copy.switchToLightLabel : copy.switchToDarkLabel;
  const ariaLabel = isDark
    ? copy.switchToLightAriaLabel
    : copy.switchToDarkAriaLabel;

  return (
    <button
      type="button"
      aria-pressed={isDark}
      aria-label={ariaLabel}
      title={ariaLabel}
      onClick={() => {
        toggleTheme();
      }}
      className={cn(
        'inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap border-2 border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-extrabold text-[var(--color-ink)] transition-colors duration-150 hover:bg-[var(--color-ink)] hover:text-[var(--color-canvas)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)] motion-reduce:transition-none',
        className,
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </button>
  );
}
