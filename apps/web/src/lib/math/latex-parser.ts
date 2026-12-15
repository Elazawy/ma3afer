export type MathSegment =
  | { type: 'text'; value: string }
  | { type: 'math'; expression: string; displayMode: boolean };

function pushText(segments: MathSegment[], value: string): void {
  if (!value) {
    return;
  }
  const last = segments[segments.length - 1];
  if (last && last.type === 'text') {
    last.value += value;
    return;
  }
  segments.push({ type: 'text', value });
}

function isEscapedAt(source: string, index: number): boolean {
  let backslashes = 0;
  for (
    let cursor = index - 1;
    cursor >= 0 && source[cursor] === '\\';
    cursor -= 1
  ) {
    backslashes += 1;
  }
  return backslashes % 2 === 1;
}

function findClosingMathDelimiter(
  source: string,
  fromIndex: number,
  delimiter: string,
  options: { stopOnBlankLine: boolean; rejectDoubleDollar?: boolean },
): number {
  let cursor = fromIndex;
  while (cursor < source.length) {
    if (
      options.stopOnBlankLine &&
      source[cursor] === '\n' &&
      source[cursor + 1] === '\n'
    ) {
      return -1;
    }
    if (
      source.startsWith(delimiter, cursor) &&
      (!options.rejectDoubleDollar || source[cursor + 1] !== '$') &&
      !isEscapedAt(source, cursor)
    ) {
      return cursor;
    }
    cursor += 1;
  }
  return -1;
}

/**
 * Splits Arabic/plain text and LaTeX math delimiters (`$$...$$`, `\\[...\\]`,
 * `\\(...\\)`, `$...$`) into ordered segments while keeping escaped `\\$` and
 * unmatched delimiters as literal text.
 */
export function parseMathSegments(input: string): MathSegment[] {
  if (!input) {
    return [];
  }

  const segments: MathSegment[] = [];
  let cursor = 0;

  while (cursor < input.length) {
    const ch = input[cursor];

    if (ch === '\\') {
      const next = input[cursor + 1];
      if (next === '\\') {
        pushText(segments, '\\\\');
        cursor += 2;
        continue;
      }
      if (next === '$') {
        pushText(segments, '$');
        cursor += 2;
        continue;
      }
      if (next === '[' || next === '(') {
        const displayMode = next === '[';
        const closing = displayMode ? '\\]' : '\\)';
        const closeIndex = findClosingMathDelimiter(
          input,
          cursor + 2,
          closing,
          { stopOnBlankLine: !displayMode },
        );
        if (closeIndex !== -1) {
          const expression = input.slice(cursor + 2, closeIndex).trim();
          if (expression.length > 0) {
            segments.push({ type: 'math', expression, displayMode });
            cursor = closeIndex + 2;
            continue;
          }
        }
        pushText(segments, input.slice(cursor, cursor + 2));
        cursor += 2;
        continue;
      }
      pushText(segments, '\\');
      cursor += 1;
      continue;
    }

    if (ch === '$') {
      if (input[cursor + 1] === '$') {
        const closeIndex = findClosingMathDelimiter(input, cursor + 2, '$$', {
          stopOnBlankLine: false,
        });
        if (closeIndex !== -1) {
          const expression = input.slice(cursor + 2, closeIndex).trim();
          if (expression.length > 0) {
            segments.push({ type: 'math', expression, displayMode: true });
            cursor = closeIndex + 2;
            continue;
          }
        }
        pushText(segments, '$$');
        cursor += 2;
        continue;
      }

      const closeIndex = findClosingMathDelimiter(input, cursor + 1, '$', {
        stopOnBlankLine: true,
        rejectDoubleDollar: true,
      });
      if (closeIndex !== -1) {
        const expression = input.slice(cursor + 1, closeIndex).trim();
        if (expression.length > 0) {
          segments.push({ type: 'math', expression, displayMode: false });
          cursor = closeIndex + 1;
          continue;
        }
      }
      pushText(segments, '$');
      cursor += 1;
      continue;
    }

    const nextSpecial = input.slice(cursor).search(/[\\$]/);
    if (nextSpecial === -1) {
      pushText(segments, input.slice(cursor));
      break;
    }
    const end = cursor + nextSpecial;
    pushText(segments, input.slice(cursor, end));
    cursor = end;
  }

  return segments;
}

/**
 * Returns whether the given string contains at least one delimited LaTeX formula.
 */
export function containsMathFormula(input: string): boolean {
  return parseMathSegments(input).some((segment) => segment.type === 'math');
}
