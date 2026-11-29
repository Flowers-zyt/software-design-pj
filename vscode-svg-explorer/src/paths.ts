/**
 * Pure path predicate shared by the file decoration provider and its tests.
 * The vscode module is deliberately not imported here.
 */
export function isSvgPath(path: string): boolean {
  return path.toLowerCase().endsWith('.svg');
}
