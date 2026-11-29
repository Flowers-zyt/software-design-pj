import { NumberValue } from '../../../domain/NumberValue.js';
import type { Command, CommandContext } from '../../../kernel/api.js';

export class CanvasCommand implements Command {
  readonly name = 'canvas';
  help(): readonly string[] { return ['canvas [w h]                         show or resize canvas']; }
  execute(context: CommandContext, args: readonly string[]): readonly string[] {
    NumberValue.count(args, 0, 2, 'canvas [w h]');
    if (args.length === 1) throw new Error('usage: canvas [w h]');
    return context.editor.canvas(args[0], args[1]);
  }
}
