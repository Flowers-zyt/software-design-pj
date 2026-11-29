import type { Shape } from '../../../domain/Shape.js';
import { Group } from '../../../domain/Group.js';
import type { ShapeProvider } from '../../../kernel/api.js';

export class GroupShapeProvider implements ShapeProvider {
  readonly type = 'g';
  readonly helpLine = 'create g <id> [in <containerId>]';
  readonly svgPriority = 0;
  matchesSvg(tag: string): boolean { return tag === 'g'; }
  create(id: string, params: readonly string[]): Shape { return Group.create(id, params); }
  fromSvg(id: string): Shape { return Group.fromSvg(id); }
}
