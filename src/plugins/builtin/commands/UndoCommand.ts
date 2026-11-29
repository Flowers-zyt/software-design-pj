import { NumberValue } from '../../../domain/NumberValue.js';
import type { Command, CommandContext } from '../../../kernel/api.js';

export class UndoCommand implements Command {
  readonly name = 'undo';
  help(): readonly string[] { return ['undo / redo                         one edit per history entry']; }
  execute(context: CommandContext, args: readonly string[]): readonly string[] {
    NumberValue.count(args, 0, 0, 'undo');
    return context.editor.undo();
  }
}
