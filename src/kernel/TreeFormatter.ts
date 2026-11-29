import type { Shape } from '../domain/Shape.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
import type { TreeDecorator, TreeLine, TreeRenderContext } from './TreeDecorator.js';

export class TreeFormatter {
  format(document: SvgDocument, decorators: readonly TreeDecorator[], context: TreeRenderContext, id?: string): readonly string[] {
    if (id !== undefined) {
      const shape = document.find(id);
      const lines = [this.decorate(shape.summary(), shape, 0, decorators, context)];
      this.append(shape.children, '', lines, 1, decorators, context);
      return lines;
    }
    const lines = [this.decorate(`svg (${document.width}x${document.height})`, undefined, 0, decorators, context)];
    this.append(document.children, '', lines, 1, decorators, context);
    return lines;
  }
  private append(children: readonly Shape[], prefix: string, lines: string[], depth: number,
    decorators: readonly TreeDecorator[], context: TreeRenderContext): void {
    children.forEach((shape, index) => {
      const last = index === children.length - 1;
      const line = this.decorate(shape.summary(), shape, depth, decorators, context);
      lines.push(`${prefix}${last ? '└── ' : '├── '}${line}`);
      this.append(shape.children, `${prefix}${last ? '    ' : '│   '}`, lines, depth + 1, decorators, context);
    });
  }
  private decorate(base: string, shape: Shape | undefined, depth: number,
    decorators: readonly TreeDecorator[], context: TreeRenderContext): string {
    const line: TreeLine = { kind: shape === undefined ? 'root' : 'shape', shape, depth };
    const labels = decorators.flatMap(decorator => decorator.decorate(line, context)).filter(label => label.length > 0);
    return labels.length ? `${base} ${labels.join(' ')}` : base;
  }
}
