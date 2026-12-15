'use client';

import 'katex/dist/katex.min.css';
import { Fragment } from 'react';
import { renderLatexToHtml } from '@/lib/math/katex-render';
import { parseMathSegments } from '@/lib/math/latex-parser';

interface QuizRichTextProps {
  text: string;
  className?: string;
}

/**
 * Renders mixed Arabic/LTR text and KaTeX-compiled LaTeX formulas inside an RTL
 * Quiz container while isolating every formula in `dir="ltr"`.
 */
export function QuizRichText({
  text,
  className,
}: QuizRichTextProps): React.JSX.Element {
  const segments = parseMathSegments(text);

  return (
    <span className={className}>
      {segments.map((segment, index) => {
        if (segment.type === 'text') {
          return (
            <span key={index} className="whitespace-pre-wrap">
              {segment.value}
            </span>
          );
        }

        const html = renderLatexToHtml(segment.expression, segment.displayMode);
        if (segment.displayMode) {
          return (
            <span
              key={index}
              dir="ltr"
              className="quiz-math-display my-2 block overflow-x-auto text-center"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        return (
          <Fragment key={index}>
            <span
              dir="ltr"
              className="quiz-math-inline inline-block align-baseline"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </Fragment>
        );
      })}
    </span>
  );
}
