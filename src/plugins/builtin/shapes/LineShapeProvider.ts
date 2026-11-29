import type { Shape } from '../../../domain/Shape.js';
import { Line } from '../../../domain/Line.js';
import type { ShapeProvider } from '../../../kernel/api.js';

export class LineShapeProvider implements ShapeProvider {
  readonly type = 'line';
  readonly helpLine = 'create line <id> <x1> <y1> <x2> <y2> [stroke] [in <containerId>]';
  readonly svgPriority = 0;
  matchesSvg(tag: string): boolean { return tag === 'line'; }
  create(id: string, params: readonly string[]): Shape { return Line.create(id, params); }
  fromSvg(id: string, attributes: Readonly<Record<string, string>>): Shape { return Line.fromSvg(id, attributes); }
}
