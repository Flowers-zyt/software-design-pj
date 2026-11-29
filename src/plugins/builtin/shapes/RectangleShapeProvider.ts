import type { Shape } from '../../../domain/Shape.js';
import { Rectangle } from '../../../domain/Rectangle.js';
import type { ShapeProvider } from '../../../kernel/api.js';

export class RectangleShapeProvider implements ShapeProvider {
  readonly type = 'rect';
  readonly helpLine = 'create rect <id> <x> <y> <w> <h> [fill] [in <containerId>]';
  readonly svgPriority = 0;
  matchesSvg(tag: string): boolean { return tag === 'rect'; }
  create(id: string, params: readonly string[]): Shape { return Rectangle.create(id, params); }
  fromSvg(id: string, attributes: Readonly<Record<string, string>>): Shape { return Rectangle.fromSvg(id, attributes); }
}
