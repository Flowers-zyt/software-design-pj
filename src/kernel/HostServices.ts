import type { DirectoryReader } from './DirectoryReader.js';
import type { EditorEvents } from './EditorEvents.js';

/** Host capabilities handed to every plugin; the plugin cannot reach the host object itself. */
export interface HostServices {
  readonly directories: DirectoryReader;
  readonly events: EditorEvents;
}
