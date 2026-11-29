import type { SvgDocument } from '../domain/SvgDocument.js';
import type { Command, CommandContext } from './Command.js';

/**
 * A command whose whole effect is one undo unit.
 *
 * The editor clones the document before `apply`; a throw discards the copy, so
 * an edit command can never leave a half-applied document or history entry.
 */
export abstract class EditCommand implements Command {
  abstract readonly name: string;
  abstract help(context: CommandContext): readonly string[];

  execute(context: CommandContext, args: readonly string[]): readonly string[] {
    return context.editor.edit(this, args, context);
  }

  abstract apply(document: SvgDocument, args: readonly string[], context: CommandContext): string;
}
