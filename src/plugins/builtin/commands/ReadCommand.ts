import { NumberValue } from '../../../domain/NumberValue.js';
import type { Command, CommandContext } from '../../../kernel/api.js';

export class ReadCommand implements Command {
  readonly name = 'read';
  help(): readonly string[] { return ['read <file.svg>                      read SVG; assign missing IDs']; }
  execute(context: CommandContext, args: readonly string[]): readonly string[] {
    NumberValue.count(args, 1, 1, 'read <file.svg>');
    return context.editor.read(args[0]!);
  }
}
