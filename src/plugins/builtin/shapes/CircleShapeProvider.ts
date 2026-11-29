import type { Shape } from '../../../domain/Shape.js';
import { Circle } from '../../../domain/Circle.js';
import type { ShapeProvider } from '../../../kernel/api.js';

export class CircleShapeProvider implements ShapeProvider {
  readonly type = 'circle';
  readonly helpLine = 'create circle <id> <cx> <cy> <r> [fill] [in <containerId>]';
  readonly svgPriority = 0;
  matchesSvg(tag: string): boolean { return tag === 'circle'; }
  create(id: string, params: readonly string[]): Shape { return Circle.create(id, params); }
  fromSvg(id: string, attributes: Readonly<Record<string, string>>): Shape { return Circle.fromSvg(id, attributes); }
}
