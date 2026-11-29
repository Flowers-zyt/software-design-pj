import type { Shape } from '../../../domain/Shape.js';
import { Ellipse } from '../../../domain/Ellipse.js';
import type { ShapeProvider } from '../../../kernel/api.js';

export class EllipseShapeProvider implements ShapeProvider {
  readonly type = 'ellipse';
  readonly helpLine = 'create ellipse <id> <cx> <cy> <rx> <ry> [fill] [in <containerId>]';
  readonly svgPriority = 0;
  matchesSvg(tag: string): boolean { return tag === 'ellipse'; }
  create(id: string, params: readonly string[]): Shape { return Ellipse.create(id, params); }
  fromSvg(id: string, attributes: Readonly<Record<string, string>>): Shape { return Ellipse.fromSvg(id, attributes); }
}
