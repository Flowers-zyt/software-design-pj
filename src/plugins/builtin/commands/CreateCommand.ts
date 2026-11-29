import { NumberValue } from '../../../domain/NumberValue.js';
import type { CommandContext } from '../../../kernel/api.js';
import { EditCommand } from '../../../kernel/api.js';
import type { SvgDocument } from '../../../domain/SvgDocument.js';

export class CreateCommand extends EditCommand {
  readonly name = 'create';
  help(context: CommandContext): readonly string[] {
    return context.registry.shapes.map(provider => provider.helpLine);
  }
  apply(document: SvgDocument, args: readonly string[], context: CommandContext): string {
    NumberValue.count(args, 2, Infinity, 'create <type> <id> [params...] [in <containerId>]');
    const params = args.slice(2);
    let parent: string | undefined;
    if (params.length >= 2 && params.at(-2) === 'in') {
      parent = params.pop()!;
      params.pop();
    }
    const id = args[1]!;
    document.ensureAvailable(id);
    const shape = context.registry.createShape(args[0]!, id, params);
    document.add(shape, parent);
    const description = context.registry.describeCreation(shape);
    return `${description}${parent === undefined ? '' : ` in g#${parent}`}`;
  }
}
