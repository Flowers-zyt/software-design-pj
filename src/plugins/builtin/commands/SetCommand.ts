import { NumberValue } from '../../../domain/NumberValue.js';
import type { SvgDocument } from '../../../domain/SvgDocument.js';
import { EditCommand } from '../../../kernel/api.js';
import type { CommandContext } from '../../../kernel/api.js';

export class SetCommand extends EditCommand {
  readonly name = 'set';
  help(): readonly string[] { return ['set <id> <attr> <value>               update allowed attribute']; }
  apply(document: SvgDocument, args: readonly string[], context: CommandContext): string {
    NumberValue.count(args, 3, 3, 'set <id> <attr> <value>');
    const shape = document.find(args[0]!);
    const attr = args[1]!;
    const value = args[2]!;
    const handler = context.registry.attributeHandlerFor(shape, attr);
    if (handler) {
      // A handler owns this pair completely: its failure must not fall through
      // to the built-in whitelist and silently apply a different modification.
      return handler.apply({ document, shape, attr, value });
    }
    shape.set(attr, value);
    return `${shape.label} updated: ${attr}=${JSON.stringify(value)}`;
  }
}
