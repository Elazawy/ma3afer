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
        'inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-subtle',
        className,
      )}
    >
      {isDark ? (
        <Sun className="size-6" aria-hidden="true" />
      ) : (
        <Moon className="size-6" aria-hidden="true" />
      )}
      <span className="sr-only">{label}</span>
    </button>
  );
}
