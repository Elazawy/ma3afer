import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { GradePicker, LandingHeader, LessonPreview } from './LandingControls';

const { brand, nav, theme, hero, preview, catalogPreview } = getMessages('ar');

describe('Student Studio homepage', () => {
  it('shows just the tracks for the selected grade and clears the selection', () => {
    render(
      <GradePicker label={hero.gradeLabel} grades={catalogPreview.grades} />,
    );
    const select = screen.getByRole('combobox', { name: hero.gradeLabel });
    for (const grade of catalogPreview.grades) {
      fireEvent.change(select, { target: { value: grade.label } });
      expect(screen.getByText(grade.tracks)).toBeVisible();
      expect(screen.getByText(grade.summary)).toBeVisible();
      fireEvent.change(select, { target: { value: '' } });
      expect(screen.queryByText(grade.tracks)).not.toBeInTheDocument();
    }
  });

  it('closes the mobile menu on Escape and after following an anchor', () => {
    render(<LandingHeader brand={brand.name} nav={nav} theme={theme} />);
    const menu = screen.getByRole('button', { name: nav.menuLabel });
    fireEvent.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(menu).toHaveFocus();
    expect(menu).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(menu);
    fireEvent.click(screen.getByRole('link', { name: nav.structureLabel }));
    expect(menu).toHaveAttribute('aria-expanded', 'false');
  });

  it('lets a visitor pause, skip ahead, and replay the sample lesson', () => {
    render(<LessonPreview copy={preview} />);
    const dialog = screen.getByRole('dialog', { hidden: true });
    Object.assign(dialog, {
      showModal: vi.fn(() => dialog.setAttribute('open', '')),
    });
    fireEvent.click(screen.getByRole('button', { name: preview.title }));
    fireEvent.click(screen.getByRole('button', { name: preview.pause }));
    expect(screen.getByRole('button', { name: preview.play })).toBeVisible();
    const first = preview.steps.at(0);
    const last = preview.steps.at(-1);
    if (!first || !last) throw new Error('Missing lesson steps');
    fireEvent.click(screen.getByRole('button', { name: last.equation }));
    expect(screen.getByText(last.explanation)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: preview.replay }));
    expect(screen.getByText(first.explanation)).toBeVisible();
  });
});
