import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { QuizRichText } from './QuizRichText';

describe('QuizRichText KaTeX & RTL renderer', () => {
  it('renders Arabic prose with inline and display LaTeX inside LTR-isolated KaTeX containers', () => {
    const { container } = render(
      <div dir="rtl">
        <QuizRichText
          text={
            'احسب قيمة $I = \\frac{V}{R}$ ثم أوجد:\n$$\\int_0^1 x^2\\,dx = \\frac{1}{3}$$'
          }
        />
      </div>,
    );

    expect(container.textContent).toContain('احسب قيمة');
    expect(container.textContent).toContain('ثم أوجد:');

    const katexNodes = container.querySelectorAll('.katex');
    expect(katexNodes.length).toBe(2);
    expect(container.querySelectorAll('.katex-mathml').length).toBe(2);

    const inlineWrapper = container.querySelector('.quiz-math-inline');
    const displayWrapper = container.querySelector('.quiz-math-display');
    expect(inlineWrapper).toHaveAttribute('dir', 'ltr');
    expect(displayWrapper).toHaveAttribute('dir', 'ltr');
    expect(inlineWrapper?.querySelector('.katex')).not.toBeNull();
    expect(displayWrapper?.querySelector('.katex')).not.toBeNull();
  });

  it('does not throw on invalid LaTeX and neutralizes unsafe HTML/URL payloads', () => {
    const { container } = render(
      <div dir="rtl">
        <QuizRichText
          text={
            '<script>alert(1)</script> المعادلة $\\frac{1$ ثم $\\href{javascript:alert(1)}{click}$'
          }
        />
      </div>,
    );

    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>alert(1)</script>');
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(container.querySelector('.katex')).not.toBeNull();
  });
});
