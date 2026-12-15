import katex from 'katex';

/**
 * Renders a LaTeX expression to sanitized KaTeX HTML + MathML without throwing on
 * malformed input or allowing unsafe `trust` HTML/link directives.
 */
export function renderLatexToHtml(
  expression: string,
  displayMode: boolean,
): string {
  return katex.renderToString(expression, {
    displayMode,
    throwOnError: false,
    strict: 'ignore',
    trust: false,
    maxSize: 20,
    maxExpand: 1000,
    output: 'htmlAndMathml',
  });
}
