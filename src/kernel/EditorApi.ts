import type { SvgDocument } from '../domain/SvgDocument.js';
import type { CommandContext } from './Command.js';
import type { EditCommand } from './EditCommand.js';
import type { EditorEvents } from './EditorEvents.js';

/** The application facade published to plugins; no host or infrastructure detail. */
export interface EditorApi {
  readonly hasDocument: boolean;
  readonly document: SvgDocument;
  readonly events: EditorEvents;
  init(width?: string, height?: string): readonly string[];
  read(path: string): readonly string[];
  save(path?: string): readonly string[];
  canvas(width?: string, height?: string): readonly string[];
  edit(command: EditCommand, args: readonly string[], context: CommandContext): readonly string[];
  undo(): readonly string[];
  redo(): readonly string[];
}
