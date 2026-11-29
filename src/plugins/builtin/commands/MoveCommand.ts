import { NumberValue } from '../../../domain/NumberValue.js';
import type { SvgDocument } from '../../../domain/SvgDocument.js';
import { EditCommand } from '../../../kernel/api.js';

export class MoveCommand extends EditCommand {
  readonly name = 'move';
  help(): readonly string[] { return ['move <id> <dx> <dy>                  move shape or group']; }
  apply(document: SvgDocument, args: readonly string[]): string {
    NumberValue.count(args, 3, 3, 'move <id> <dx> <dy>');
    const shape = document.find(args[0]!);
    const dx = NumberValue.parse(args[1]!);
    const dy = NumberValue.parse(args[2]!);
    shape.move(dx, dy);
    return shape.isContainer ? `${shape.label} moved by (${dx},${dy})` : `${shape.label} moved to ${shape.position()}`;
  }
}
