import { describe, expect, it } from 'vitest';
import { containsMathFormula, parseMathSegments } from './latex-parser';

describe('LaTeX math parser', () => {
  it('parses inline $...$ and \\(...\\) alongside Arabic text', () => {
    expect(
      parseMathSegments('احسب قيمة $I = \\frac{V}{R}$ بوحدة الأمبير.'),
    ).toEqual([
      { type: 'text', value: 'احسب قيمة ' },
      { type: 'math', expression: 'I = \\frac{V}{R}', displayMode: false },
      { type: 'text', value: ' بوحدة الأمبير.' },
    ]);

    expect(
      parseMathSegments('العلاقة \\(\\vec{F} = m\\vec{a}\\) صحيحة.'),
    ).toEqual([
      { type: 'text', value: 'العلاقة ' },
      {
        type: 'math',
        expression: '\\vec{F} = m\\vec{a}',
        displayMode: false,
      },
      { type: 'text', value: ' صحيحة.' },
    ]);
  });

  it('parses display $$...$$ and \\[...\\] formulas including multi-line expressions', () => {
    const input =
      'ادرس التكامل الآتي:\n$$\\int_0^1 x^2\\,dx\n= \\frac{1}{3}$$\nثم احسب \\[E = mc^2\\].';
    expect(parseMathSegments(input)).toEqual([
      { type: 'text', value: 'ادرس التكامل الآتي:\n' },
      {
        type: 'math',
        expression: '\\int_0^1 x^2\\,dx\n= \\frac{1}{3}',
        displayMode: true,
      },
      { type: 'text', value: '\nثم احسب ' },
      { type: 'math', expression: 'E = mc^2', displayMode: true },
      { type: 'text', value: '.' },
    ]);
  });

  it('preserves escaped \\$ and unmatched single $ as plain text and ignores blank math delimiters', () => {
    expect(parseMathSegments('السعر \\$50 و $x + 1$ فقط')).toEqual([
      { type: 'text', value: 'السعر $50 و ' },
      { type: 'math', expression: 'x + 1', displayMode: false },
      { type: 'text', value: ' فقط' },
    ]);

    expect(parseMathSegments('نص يحتوي على $ غير مغلق')).toEqual([
      { type: 'text', value: 'نص يحتوي على $ غير مغلق' },
    ]);

    expect(parseMathSegments('علامة فارغة $ $ لا تُفسّر كمعادلة')).toEqual([
      { type: 'text', value: 'علامة فارغة $ $ لا تُفسّر كمعادلة' },
    ]);

    expect(
      parseMathSegments('سطر أول $غير مغلق\n\nسطر ثان $مغلق$ هنا'),
    ).toEqual([
      { type: 'text', value: 'سطر أول $غير مغلق\n\nسطر ثان ' },
      { type: 'math', expression: 'مغلق', displayMode: false },
      { type: 'text', value: ' هنا' },
    ]);
  });

  it('handles escaped \\$ inside math expressions and detects formula presence accurately', () => {
    expect(parseMathSegments('المقدار $a + \\$b$ هنا')).toEqual([
      { type: 'text', value: 'المقدار ' },
      { type: 'math', expression: 'a + \\$b', displayMode: false },
      { type: 'text', value: ' هنا' },
    ]);

    expect(containsMathFormula('نص عربي بدون معادلات')).toBe(false);
    expect(containsMathFormula('سعر الكتاب \\$100')).toBe(false);
    expect(containsMathFormula('سعر الكتاب $100 فقط')).toBe(false);
    expect(containsMathFormula('القانون $V = IR$')).toBe(true);
    expect(containsMathFormula('$$x^2 + y^2 = r^2$$')).toBe(true);
    expect(containsMathFormula('\\(a+b\\)')).toBe(true);
    expect(containsMathFormula('\\[a+b\\]')).toBe(true);
  });
});
