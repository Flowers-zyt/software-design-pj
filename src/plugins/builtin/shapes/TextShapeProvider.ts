import type { Shape } from '../../../domain/Shape.js';
import { Text } from '../../../domain/Text.js';
import type { ShapeProvider } from '../../../kernel/api.js';

export class TextShapeProvider implements ShapeProvider {
  readonly type = 'text';
  readonly helpLine = 'create text <id> <x> <y> "content" [in <containerId>]';
  readonly svgPriority = 0;
  matchesSvg(tag: string): boolean { return tag === 'text'; }
  create(id: string, params: readonly string[]): Shape { return Text.create(id, params); }
  fromSvg(id: string, attributes: Readonly<Record<string, string>>, text: string): Shape {
    return Text.fromSvg(id, attributes, text);
  }
}
