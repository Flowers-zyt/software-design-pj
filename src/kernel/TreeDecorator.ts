import type { SvgDocument } from '../domain/SvgDocument.js';
import type { Shape } from '../domain/Shape.js';
import type { EditorApi } from './EditorApi.js';

export interface TreeLine {
  readonly kind: 'root' | 'shape';
  readonly shape: Shape | undefined;
  readonly depth: number;
}

export interface TreeRenderContext {
  readonly editor: EditorApi;
  readonly document: SvgDocument;
}

/**
 * Extension point 3: suffix labels on one structural-tree line.
 *
 * Decorators are called in registration order; each may contribute zero or
 * more labels. The renderer itself never changes when a decorator is added.
 */
export interface TreeDecorator {
  readonly name: string;
  decorate(line: TreeLine, context: TreeRenderContext): readonly string[];
}
