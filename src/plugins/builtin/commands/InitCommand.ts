import { NumberValue } from '../../../domain/NumberValue.js';
import type { Command, CommandContext } from '../../../kernel/api.js';

export class InitCommand implements Command {
  readonly name = 'init';
  help(): readonly string[] { return ['init [w] [h]                         new canvas (default 800x600)']; }
  execute(context: CommandContext, args: readonly string[]): readonly string[] {
    NumberValue.count(args, 0, 2, 'init [w] [h]');
    return context.editor.init(args[0], args[1]);
  }
}
