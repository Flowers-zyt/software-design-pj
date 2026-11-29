import type { Shape } from '../../domain/Shape.js';
import type { ShapeProvider } from '../../kernel/api.js';
import { Box } from './Box.js';

export class BoxShapeProvider implements ShapeProvider {
  readonly type = 'box';
  readonly helpLine = 'create box <id> <x> <y> <w> <h> "label" [in <containerId>]';
  /** Wins over the generic `g` provider for `<g data-kind="box">`. */
  readonly svgPriority = 10;

  matchesSvg(tag: string, attributes: Readonly<Record<string, string>>): boolean {
    return tag === 'g' && attributes['data-kind'] === 'box';
  }

  create(id: string, params: readonly string[]): Shape { return Box.create(id, params); }
  fromSvg(id: string): Shape { return Box.fromSvg(id); }

  describeCreation(shape: Shape): string {
    const box = shape as Box;
    return `${box.label} created (g#${box.id} + rect#${box.id}-rect + text#${box.id}-label)`;
  }

  validateRead(shape: Shape): void {
    if (!(shape instanceof Box)) throw new Error(`invalid box: expected composite, got ${shape.type}`);
    const ids = new Set(shape.children.map(child => child.id));
    if (!ids.has(`${shape.id}-rect`) || !ids.has(`${shape.id}-label`)) {
      throw new Error(`invalid box ${shape.label}: expected rect#${shape.id}-rect and text#${shape.id}-label`);
    }
    if (shape.fillRectangle.type !== 'rect' || shape.labelText.type !== 'text') {
      throw new Error(`invalid box ${shape.label}: required children have wrong types`);
    }
  }
}
