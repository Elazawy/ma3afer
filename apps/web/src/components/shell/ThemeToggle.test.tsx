import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { THEME_STORAGE_KEY } from '@/lib/theme';
import { ThemeToggle } from './ThemeToggle';

describe('ThemeToggle', () => {
  const messages = getMessages('ar');

  beforeEach(() => {
    delete document.documentElement.dataset.theme;
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete document.documentElement.dataset.theme;
    window.localStorage.clear();
  });

  it('toggles between Mineral Mist (light) and Midnight Ink (dark) and persists preference', () => {
    render(<ThemeToggle copy={messages.theme} />);

    const button = screen.getByRole('button', {
      name: messages.theme.switchToDarkAriaLabel,
    });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveTextContent(messages.theme.switchToDarkLabel);

    fireEvent.click(button);

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveAttribute(
      'aria-label',
      messages.theme.switchToLightAriaLabel,
    );
    expect(button).toHaveTextContent(messages.theme.switchToLightLabel);

    fireEvent.click(button);

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('reflects an already-active dark dataset theme on mount and syncs theme-color meta', () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#A82402';
    document.head.appendChild(meta);

    try {
      document.documentElement.dataset.theme = 'dark';
      render(<ThemeToggle copy={messages.theme} />);

      const button = screen.getByRole('button', {
        name: messages.theme.switchToLightAriaLabel,
      });
      expect(button).toHaveAttribute('aria-pressed', 'true');

      fireEvent.click(button);
      expect(meta.getAttribute('content')).toBe('#A82402');

      fireEvent.click(button);
      expect(meta.getAttribute('content')).toBe('#071A21');
    } finally {
      meta.remove();
    }
  });
});
