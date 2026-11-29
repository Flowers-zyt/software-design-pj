import { NumberValue } from '../../../domain/NumberValue.js';
import type { SvgDocument } from '../../../domain/SvgDocument.js';
import { EditCommand } from '../../../kernel/api.js';

export class GroupCommand extends EditCommand {
  readonly name = 'group';
  help(): readonly string[] { return ['group <newGid> <id1> <id2>...         collect existing shapes in tree order']; }
  apply(document: SvgDocument, args: readonly string[]): string {
    NumberValue.count(args, 2, Infinity, 'group <newGid> <id1> <id2>...');
    const shape = document.group(args[0]!, args.slice(1));
    return `${shape.label} created with ${shape.children.length} children`;
  }
}
