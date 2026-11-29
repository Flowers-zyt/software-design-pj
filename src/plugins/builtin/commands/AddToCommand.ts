import { NumberValue } from '../../../domain/NumberValue.js';
import type { SvgDocument } from '../../../domain/SvgDocument.js';
import { EditCommand } from '../../../kernel/api.js';

export class AddToCommand extends EditCommand {
  readonly name = 'addto';
  help(): readonly string[] { return ['addto <gid> <id>                     append an existing shape to group']; }
  apply(document: SvgDocument, args: readonly string[]): string {
    NumberValue.count(args, 2, 2, 'addto <gid> <id>');
    document.addTo(args[0]!, args[1]!);
    return `${document.find(args[1]!).label} added to g#${args[0]}`;
  }
}
