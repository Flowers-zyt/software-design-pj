/**
 * Offset <-> line/character conversion for a text document.
 *
 * This module has no vscode dependency so the line mapping used by the outline
 * provider can be unit-tested with node:test.
 */

export interface LineCharacter {
  readonly line: number;
  readonly character: number;
}

/**
 * Compute the offsets at which every line starts. Both LF and CRLF line
 * endings are supported (lone CR is accepted as well). The returned array
 * always starts with 0.
 */
export function computeLineStarts(text: string): number[] {
  const starts: number[] = [0];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 13) {
      // Treat \r\n as one line break and put the next line after the \n.
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 10) {
        i++;
      }
      starts.push(i + 1);
    } else if (code === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

/**
 * Map a document offset to a zero-based line and character using a line-start
 * array produced by {@link computeLineStarts}.
 */
export function offsetToLineCharacter(
  offset: number,
  lineStarts: readonly number[],
): LineCharacter {
  const target = Math.max(0, offset);
  if (lineStarts.length === 0) {
    return { line: 0, character: target };
  }

  // Find the last line start that is <= target.
  let low = 0;
  let high = lineStarts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const start = lineStarts[middle]!;
    if (start <= target) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }

  return { line: low, character: target - lineStarts[low]! };
}
