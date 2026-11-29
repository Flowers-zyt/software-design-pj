export type DirectoryEntryKind = 'directory' | 'file' | 'other';

export interface DirectoryEntry {
  readonly name: string;
  readonly kind: DirectoryEntryKind;
}

/**
 * Adapter port for listing one directory.
 *
 * Implementations throw `Error("cannot read directory: <resolved path>")`;
 * they never return partial listings.
 */
export interface DirectoryReader {
  list(path: string): readonly DirectoryEntry[];
}
