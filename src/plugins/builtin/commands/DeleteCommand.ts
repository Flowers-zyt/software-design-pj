import { NumberValue } from '../../../domain/NumberValue.js';
import type { SvgDocument } from '../../../domain/SvgDocument.js';
import { EditCommand } from '../../../kernel/api.js';
import type { CommandContext } from '../../../kernel/api.js';

export class DeleteCommand extends EditCommand {
  readonly name = 'delete';
  help(): readonly string[] { return ['delete <id>                          delete entire subtree']; }
  apply(document: SvgDocument, args: readonly string[]): string {
    NumberValue.count(args, 1, 1, 'delete <id>');
    return `${document.delete(args[0]!).label} deleted`;
  }
}
