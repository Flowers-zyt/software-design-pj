import * as vscode from 'vscode';
import { SvgFileDecorationProvider } from './SvgFileDecorationProvider';
import { SvgOutlineProvider } from './SvgOutlineProvider';

/**
 * Extension entry point.
 *
 * Registers:
 *  - an Explorer file decoration for `.svg` files (badge `[]`);
 *  - a native Outline symbol provider for `.svg` text documents.
 *
 * Both registrations are disposed through context.subscriptions when the
 * extension is deactivated.
 */
export function activate(context: vscode.ExtensionContext): void {
  const decorationProvider = new SvgFileDecorationProvider();
  const outlineProvider = new SvgOutlineProvider();

  context.subscriptions.push(
    vscode.window.registerFileDecorationProvider(decorationProvider),
    vscode.languages.registerDocumentSymbolProvider(
      { scheme: 'file', pattern: '**/*.svg' },
      outlineProvider,
      { label: 'SVG Outline' },
    ),
  );
}

export function deactivate(): void {
  // Nothing else to release: registrations are disposed by VS Code.
}
