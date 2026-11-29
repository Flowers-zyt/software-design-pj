import { NumberValue } from '../../../domain/NumberValue.js';
import type { SvgDocument } from '../../../domain/SvgDocument.js';
import { EditCommand } from '../../../kernel/api.js';

export class ScaleCommand extends EditCommand {
  readonly name = 'scale';
  help(): readonly string[] { return ['scale <id> <factor>                  scale geometry about origin']; }
  apply(document: SvgDocument, args: readonly string[]): string {
    NumberValue.count(args, 2, 2, 'scale <id> <factor>');
    const factor = NumberValue.positive(args[1]!, 'scale factor');
    const shape = document.find(args[0]!);
    shape.scale(factor);
    return `${shape.label} scaled by ${factor}`;
  }
}
