import type { TreeDecorator, TreeLine } from '../../kernel/api.js';

export class BoxTypeDecorator implements TreeDecorator {
  readonly name = 'box-type-label';
  decorate(line: TreeLine): readonly string[] {
    return line.kind === 'shape' && line.shape?.type === 'box' ? ['(box)'] : [];
  }
}
