import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { DirectoryEntry, DirectoryReader } from '../kernel/DirectoryReader.js';

/** Filesystem adapter for the `dir` command port. */
export class NodeDirectoryReader implements DirectoryReader {
  list(path: string): readonly DirectoryEntry[] {
    const target = resolve(path);
    try {
      return readdirSync(target, { withFileTypes: true }).map(entry => ({
        name: entry.name,
        kind: entry.isDirectory() ? 'directory' : entry.isFile() ? 'file' : 'other',
      }));
    } catch {
      throw new Error(`cannot read directory: ${target}`);
    }
  }
}
