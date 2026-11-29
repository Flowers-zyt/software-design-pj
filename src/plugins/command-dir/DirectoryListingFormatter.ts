import type { DirectoryEntry, DirectoryEntryKind } from '../../kernel/api.js';

/** Pure, deterministic rendering of one directory listing. */
export class DirectoryListingFormatter {
  format(entries: readonly DirectoryEntry[]): readonly string[] {
    if (!entries.length) return ['(empty directory)'];
    const rank: Record<DirectoryEntryKind, number> = { directory: 0, file: 1, other: 2 };
    const marker: Record<DirectoryEntryKind, string> = { directory: '[DIR]', file: '[FILE]', other: '[LINK]' };
    const sorted = [...entries].sort((left, right) =>
      rank[left.kind] - rank[right.kind] || (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));
    return sorted.map(entry => `${marker[entry.kind]}  ${entry.name}`);
  }
}
