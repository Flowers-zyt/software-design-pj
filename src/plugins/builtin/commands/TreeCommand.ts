import { NumberValue } from '../../../domain/NumberValue.js';
import type { Command, CommandContext } from '../../../kernel/api.js';
import { TreeFormatter } from '../../../kernel/api.js';

export class TreeCommand implements Command {
  readonly name = 'tree';
  help(): readonly string[] { return ['tree [id] / show <id>                inspect structure or properties']; }
  execute(context: CommandContext, args: readonly string[]): readonly string[] {
    NumberValue.count(args, 0, 1, 'tree [id]');
    const document = context.editor.document;
    return new TreeFormatter().format(document, context.registry.decorators, { editor: context.editor, document }, args[0]);
  }
}
