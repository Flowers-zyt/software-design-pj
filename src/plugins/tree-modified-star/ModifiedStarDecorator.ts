import type { SvgDocument } from '../../domain/SvgDocument.js';
import type { Shape } from '../../domain/Shape.js';
import type { EditorEvents, TreeDecorator, TreeLine, TreeRenderContext } from '../../kernel/api.js';

interface Baseline {
  readonly root: string;
  readonly shapes: ReadonlyMap<string, string>;
}

/**
 * `*` means "current content differs from the last saved baseline".
 *
 * The baseline is captured from editor baseline events (init/read/save) and is
 * kept only in this instance. Container signatures include children, so a
 * changed child also marks its ancestors; undo back to the saved content makes
 * the star disappear.
 */
export class ModifiedStarDecorator implements TreeDecorator {
  readonly name = 'modified-star';
  private baseline: Baseline | undefined;

  constructor(events: EditorEvents) {
    events.subscribe(event => {
      if (event.kind === 'baseline') this.baseline = this.capture(event.document);
    });
  }

  decorate(line: TreeLine, context: TreeRenderContext): readonly string[] {
    if (!this.baseline) return [];
    if (line.kind === 'root') {
      return rootSignature(context.document) === this.baseline.root ? [] : ['*'];
    }
    const shape = line.shape!;
    return shapeSignature(shape) === this.baseline.shapes.get(shape.id) ? [] : ['*'];
  }

  private capture(document: SvgDocument): Baseline {
    const shapes = new Map<string, string>();
    const collect = (items: readonly Shape[]): void => {
      for (const shape of items) {
        shapes.set(shape.id, shapeSignature(shape));
        collect(shape.children);
      }
    };
    collect(document.children);
    return { root: rootSignature(document), shapes };
  }
}

function rootSignature(document: SvgDocument): string {
  return JSON.stringify([
    document.width,
    document.height,
    sortedEntries(document.attributes()),
    document.children.map(shapeSignature),
  ]);
}

function shapeSignature(shape: Shape): string {
  return JSON.stringify([
    shape.type,
    sortedEntries(shape.attributes()),
    shape.text ?? null,
    shape.children.map(shapeSignature),
  ]);
}

function sortedEntries(attributes: Readonly<Record<string, string>>): readonly (readonly [string, string])[] {
  return Object.entries(attributes).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
}
