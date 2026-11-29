import { NumberValue } from '../../../domain/NumberValue.js';
import type { SvgDocument } from '../../../domain/SvgDocument.js';
import { EditCommand } from '../../../kernel/api.js';

export class UngroupCommand extends EditCommand {
  readonly name = 'ungroup';
  help(): readonly string[] { return ['ungroup <gid>                        dissolve a nested group']; }
  apply(document: SvgDocument, args: readonly string[]): string {
    NumberValue.count(args, 1, 1, 'ungroup <gid>');
    document.ungroup(args[0]!);
    return `g#${args[0]} ungrouped`;
  }
}
