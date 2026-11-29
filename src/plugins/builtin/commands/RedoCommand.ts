import { NumberValue } from '../../../domain/NumberValue.js';
import type { Command, CommandContext } from '../../../kernel/api.js';

export class RedoCommand implements Command {
  readonly name = 'redo';
  help(): readonly string[] { return []; }
  execute(context: CommandContext, args: readonly string[]): readonly string[] {
    NumberValue.count(args, 0, 0, 'redo');
    return context.editor.redo();
  }
}
