import * as vscode from 'vscode';
import { isSvgPath } from './paths';
import { computeLineStarts, offsetToLineCharacter } from './positions';
import {
  OutlineNode,
  SvgOutlineParser,
} from './SvgOutlineParser';

/**
 * Supplies the native Outline view with the SVG element hierarchy.
 *
 * The parser only understands XML structure, not SVG semantics. While the
 * user is typing malformed XML, parse() throws; this provider then returns an
 * empty list so the Outline is cleared rather than showing stale symbols.
 */
export class SvgOutlineProvider implements vscode.DocumentSymbolProvider {
  private readonly parser = new SvgOutlineParser();

  public provideDocumentSymbols(
    document: vscode.TextDocument,
  ): vscode.DocumentSymbol[] {
    if (document.uri.scheme !== 'file' || !isSvgPath(document.uri.path)) {
      return [];
    }

    const source = document.getText();
    try {
      const roots = this.parser.parse(source);
      const lineStarts = computeLineStarts(source);
      return roots.map((root) => toDocumentSymbol(root, source, lineStarts));
    } catch {
      // Malformed/incomplete XML: clear the outline, never crash the host.
      return [];
    }
  }
}

function toDocumentSymbol(
  node: OutlineNode,
  source: string,
  lineStarts: readonly number[],
): vscode.DocumentSymbol {
  const range = new vscode.Range(
    toPosition(node.start, lineStarts),
    toPosition(node.end, lineStarts),
  );
  const startTagEnd = findStartTagEnd(source, node.start);
  const selectionRange = new vscode.Range(
    toPosition(node.start, lineStarts),
    toPosition(startTagEnd, lineStarts),
  );
  const kind =
    node.children.length > 0 ? vscode.SymbolKind.Object : vscode.SymbolKind.Field;

  const symbol = new vscode.DocumentSymbol(
    node.name,
    node.tag,
    kind,
    range,
    selectionRange,
  );
  symbol.children = node.children.map((child) =>
    toDocumentSymbol(child, source, lineStarts),
  );
  return symbol;
}

/** Offset just after the `>` of the start tag beginning at `start`. */
function findStartTagEnd(source: string, start: number): number {
  let quote: string | null = null;
  for (let i = start + 1; i < source.length; i++) {
    const ch = source[i]!;
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i + 1;
    }
  }
  return Math.min(start + 1, source.length);
}

function toPosition(offset: number, lineStarts: readonly number[]): vscode.Position {
  const { line, character } = offsetToLineCharacter(offset, lineStarts);
  return new vscode.Position(line, character);
}
