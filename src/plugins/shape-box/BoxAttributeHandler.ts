import type { Shape } from '../../domain/Shape.js';
import type { AttributeHandler, AttributeUpdate } from '../../kernel/api.js';
import { Box } from './Box.js';

export class BoxAttributeHandler implements AttributeHandler {
  readonly name = 'box-attributes';
  readonly priority = 10;

  handles(shape: Shape, attr: string): boolean {
    return shape.type === 'box' && (attr === 'fill' || attr === 'label');
  }

  apply(update: AttributeUpdate): string {
    const box = update.shape as Box;
    if (update.attr === 'fill') {
      box.setFill(update.value);
      return `${box.label} fill propagated to ${box.id}-rect`;
    }
    box.setLabel(update.value);
    return `${box.label} label updated: ${JSON.stringify(update.value)}`;
  }
}
