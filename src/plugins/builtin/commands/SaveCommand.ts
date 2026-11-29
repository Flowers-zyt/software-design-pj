import { NumberValue } from '../../../domain/NumberValue.js';
import type { Command, CommandContext } from '../../../kernel/api.js';

export class SaveCommand implements Command {
  readonly name = 'save';
  help(): readonly string[] { return ['save [file.svg]                      save SVG; remember successful path']; }
  execute(context: CommandContext, args: readonly string[]): readonly string[] {
    NumberValue.count(args, 0, 1, 'save [file.svg]');
    return context.editor.save(args[0]);
  }
}
