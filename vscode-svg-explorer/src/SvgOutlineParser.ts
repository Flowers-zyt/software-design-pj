/**
 * A small, tolerant SVG/XML outline scanner.
 *
 * This module intentionally has no dependency on the `vscode` module so it can
 * be tested with plain node:test. It does not build a DOM and it does not
 * validate SVG semantics; it only extracts the element hierarchy and source
 * offsets that the outline provider needs.
 */

export interface OutlineNode {
  /** Display label: `tag#id` when the element has a non-empty id, else `tag`. */
  name: string;
  /** Tag name without a namespace prefix. */
  tag: string;
  /** Raw id attribute value, omitted when the element has no non-empty id. */
  id?: string;
  /** Offset of the opening `<`. */
  start: number;
  /** Offset just after the element's closing `>` (or after its start tag when self-closing). */
  end: number;
  children: OutlineNode[];
}

/**
 * Error thrown by {@link SvgOutlineParser}. The extension catches it and
 * returns an empty outline instead of surfacing a crash.
 */
export class SvgParseError extends Error {
  public readonly offset: number;

  public constructor(message: string, offset: number) {
    super(message);
    this.name = 'SvgParseError';
    this.offset = offset;
  }
}

interface OpenElement {
  readonly node: OutlineNode;
  readonly rawTag: string;
  readonly start: number;
}

const CDATA_OPEN = '<![CDATA[';
const COMMENT_OPEN = '<!--';
const PROCESSING_INSTRUCTION_OPEN = '<?';

export class SvgOutlineParser {
  /**
   * Parse the element hierarchy from XML source text.
   *
   * Comments, processing instructions, DOCTYPE/declarations and CDATA are
   * skipped. Exactly one top-level element is allowed. Throws
   * {@link SvgParseError} for malformed input; never returns a partial tree.
   */
  public parse(source: string): readonly OutlineNode[] {
    const length = source.length;
    const roots: OutlineNode[] = [];
    const stack: OpenElement[] = [];
    let index = 0;

    while (index < length) {
      const open = source.indexOf('<', index);
      if (open < 0) {
        break;
      }

      if (source.startsWith(COMMENT_OPEN, open)) {
        const close = source.indexOf('-->', open + COMMENT_OPEN.length);
        if (close < 0) {
          throw new SvgParseError(`Unterminated comment at offset ${open}`, open);
        }
        index = close + 3;
        continue;
      }

      if (source.startsWith(CDATA_OPEN, open)) {
        const close = source.indexOf(']]>', open + CDATA_OPEN.length);
        if (close < 0) {
          throw new SvgParseError(`Unterminated CDATA section at offset ${open}`, open);
        }
        index = close + 3;
        continue;
      }

      if (source.startsWith(PROCESSING_INSTRUCTION_OPEN, open)) {
        const close = source.indexOf('?>', open + PROCESSING_INSTRUCTION_OPEN.length);
        if (close < 0) {
          throw new SvgParseError(
            `Unterminated processing instruction at offset ${open}`,
            open,
          );
        }
        index = close + 2;
        continue;
      }

      if (source.startsWith('<!', open)) {
        index = skipDeclaration(source, open);
        continue;
      }

      if (source.startsWith('</', open)) {
        index = this.closeElement(source, open, stack);
        continue;
      }

      index = this.openElement(source, open, roots, stack);
    }

    if (stack.length > 0) {
      const unclosed = stack[stack.length - 1]!;
      throw new SvgParseError(
        `Unclosed element <${unclosed.rawTag}> at offset ${unclosed.start} (reached end of input)`,
        unclosed.start,
      );
    }

    return roots;
  }

  private openElement(
    source: string,
    open: number,
    roots: OutlineNode[],
    stack: OpenElement[],
  ): number {
    const nameStart = open + 1;
    let cursor = nameStart;
    while (cursor < source.length && !isNameTerminator(source.charCodeAt(cursor))) {
      cursor++;
    }

    if (cursor === nameStart) {
      throw new SvgParseError(`Invalid start tag at offset ${open}`, open);
    }

    const rawTag = source.slice(nameStart, cursor);
    const tagEnd = findStartTagEnd(source, cursor);
    if (tagEnd < 0) {
      throw new SvgParseError(
        `Unterminated start tag <${rawTag}> at offset ${open}`,
        open,
      );
    }

    let attributesEnd = tagEnd;
    let selfClosing = false;
    for (let i = tagEnd - 1; i >= cursor; i--) {
      const ch = source[i]!;
      if (isWhitespace(ch)) {
        continue;
      }
      if (ch === '/') {
        selfClosing = true;
        attributesEnd = i;
      }
      break;
    }

    const attributes = source.slice(cursor, attributesEnd);
    const id = extractId(attributes);
    const tag = stripNamespacePrefix(rawTag);
    const node: OutlineNode = {
      name: id === undefined ? tag : `${tag}#${id}`,
      tag,
      start: open,
      end: tagEnd + 1,
      children: [],
    };
    if (id !== undefined) {
      node.id = id;
    }

    const parent = stack.length > 0 ? stack[stack.length - 1]!.node : undefined;
    if (parent !== undefined) {
      parent.children.push(node);
    } else {
      if (roots.length > 0) {
        throw new SvgParseError(`Multiple top-level elements at offset ${open}`, open);
      }
      roots.push(node);
    }

    if (!selfClosing) {
      stack.push({ node, rawTag, start: open });
    }

    return tagEnd + 1;
  }

  private closeElement(source: string, open: number, stack: OpenElement[]): number {
    let cursor = skipWhitespace(source, open + 2);
    const nameStart = cursor;
    while (cursor < source.length && !isNameTerminator(source.charCodeAt(cursor))) {
      cursor++;
    }

    const rawTag = source.slice(nameStart, cursor);
    if (rawTag.length === 0) {
      throw new SvgParseError(`Invalid closing tag at offset ${open}`, open);
    }

    cursor = skipWhitespace(source, cursor);
    if (cursor >= source.length) {
      throw new SvgParseError(
        `Unterminated closing tag </${rawTag}> at offset ${open}`,
        open,
      );
    }
    if (source[cursor] !== '>') {
      throw new SvgParseError(
        `Malformed closing tag </${rawTag}> at offset ${open}`,
        open,
      );
    }

    const current = stack[stack.length - 1];
    if (current === undefined) {
      throw new SvgParseError(
        `Unexpected closing tag </${rawTag}> at offset ${open}`,
        open,
      );
    }
    if (current.rawTag !== rawTag) {
      throw new SvgParseError(
        `Mismatched closing tag </${rawTag}> at offset ${open}; expected </${current.rawTag}>`,
        open,
      );
    }

    current.node.end = cursor + 1;
    stack.pop();
    return cursor + 1;
  }
}

/** Find the `>` that ends a start tag, ignoring `>` inside quoted attributes. */
function findStartTagEnd(source: string, from: number): number {
  let quote: string | null = null;
  for (let i = from; i < source.length; i++) {
    const ch = source[i]!;
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
  }
  return -1;
}

/**
 * Skip `<!DOCTYPE ...>` or another declaration, including an internal subset
 * such as `<!DOCTYPE svg [ <!ENTITY ...> ]>`.
 */
function skipDeclaration(source: string, open: number): number {
  let quote: string | null = null;
  let bracketDepth = 0;

  for (let i = open + 2; i < source.length; i++) {
    const ch = source[i]!;
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '[') {
      bracketDepth++;
    } else if (ch === ']' && bracketDepth > 0) {
      bracketDepth--;
    } else if (ch === '>' && bracketDepth === 0) {
      return i + 1;
    }
  }

  throw new SvgParseError(`Unterminated declaration at offset ${open}`, open);
}

function extractId(attributes: string): string | undefined {
  const length = attributes.length;
  let index = 0;

  while (index < length) {
    while (index < length && isWhitespace(attributes[index]!)) {
      index++;
    }
    if (index >= length) {
      break;
    }

    const nameStart = index;
    while (index < length) {
      const ch = attributes[index]!;
      if (isWhitespace(ch) || ch === '=') {
        break;
      }
      index++;
    }
    const name = attributes.slice(nameStart, index);
    if (name.length === 0) {
      // Malformed character; skip it so the loop always makes progress.
      index++;
      continue;
    }

    while (index < length && isWhitespace(attributes[index]!)) {
      index++;
    }
    if (attributes[index] !== '=') {
      // A bare attribute (or the end of the tag): move on to the next one.
      continue;
    }

    index++; // '='
    while (index < length && isWhitespace(attributes[index]!)) {
      index++;
    }

    let value: string;
    const quote = attributes[index];
    if (quote === '"' || quote === "'") {
      index++;
      const valueStart = index;
      while (index < length && attributes[index] !== quote) {
        index++;
      }
      value = attributes.slice(valueStart, index);
      if (index < length) {
        index++; // closing quote
      }
    } else {
      const valueStart = index;
      while (index < length && !isWhitespace(attributes[index]!)) {
        index++;
      }
      value = attributes.slice(valueStart, index);
    }

    if (name === 'id' && value.length > 0) {
      return value;
    }
  }

  return undefined;
}

function stripNamespacePrefix(tag: string): string {
  const colon = tag.lastIndexOf(':');
  if (colon >= 0 && colon < tag.length - 1) {
    return tag.slice(colon + 1);
  }
  return tag;
}

function skipWhitespace(source: string, from: number): number {
  let cursor = from;
  while (cursor < source.length && isWhitespace(source[cursor]!)) {
    cursor++;
  }
  return cursor;
}

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
}

function isNameTerminator(code: number): boolean {
  // End of tag name at whitespace, '/', '<' or '>'.
  return code <= 32 || code === 47 || code === 60 || code === 62;
}
