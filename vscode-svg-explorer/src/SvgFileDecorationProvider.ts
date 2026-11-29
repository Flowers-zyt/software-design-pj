import * as vscode from 'vscode';
import { isSvgPath } from './paths';

/**
 * Explorer decoration for SVG files. This only affects the Explorer UI; it
 * never renames a file or changes its contents.
 */
export class SvgFileDecorationProvider implements vscode.FileDecorationProvider {
  public async provideFileDecoration(
    uri: vscode.Uri,
  ): Promise<vscode.FileDecoration | undefined> {
    if (uri.scheme !== 'file' || !isSvgPath(uri.path)) {
      return undefined;
    }

    // A directory may also be named "*.svg"; do not decorate directories.
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      if ((stat.type & vscode.FileType.Directory) !== 0) {
        return undefined;
      }
    } catch {
      // If the entry cannot be inspected, keep the path-based decoration.
    }

    return {
      badge: '[]',
      tooltip: 'SVG file',
    };
  }
}
