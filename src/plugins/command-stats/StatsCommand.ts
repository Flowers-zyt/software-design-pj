import type { Shape } from '../../domain/Shape.js';
import type { Command, CommandContext } from '../../kernel/api.js';
import { helpLine } from '../../kernel/api.js';

/** Command plugin: leaf count by shape type, in first-appearance order. */
export class StatsCommand implements Command {
  readonly name = 'stats';
  help(): readonly string[] { return [helpLine('stats', 'count leaf shapes by type')]; }
  execute(context: CommandContext): readonly string[] {
    const document = context.editor.document;
    const counts = new Map<string, number>();
    let total = 0;
    let containers = 0;
    const walk = (shapes: readonly Shape[]): void => {
      for (const shape of shapes) {
        if (shape.isContainer) {
          containers++;
          walk(shape.children);
        } else {
          total++;
          counts.set(shape.type, (counts.get(shape.type) ?? 0) + 1);
        }
      }
    };
    walk(document.children);
    const parts = [...counts].map(([type, count]) => `${type}: ${count}`);
    parts.push(`(total ${total}, containers ${containers})`);
    return [parts.join('  ')];
  }
}
