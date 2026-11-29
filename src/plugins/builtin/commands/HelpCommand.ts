import { NumberValue } from '../../../domain/NumberValue.js';
import type { Command, CommandContext } from '../../../kernel/api.js';

export class HelpCommand implements Command {
  readonly name = 'help';
  help(): readonly string[] { return []; }
  execute(context: CommandContext, args: readonly string[]): readonly string[] {
    NumberValue.count(args, 0, 0, 'help');
    const lines: string[] = [];
    for (const command of context.registry.commands) {
      // Keep the help entry (and its footer) last even when plugins were
      // registered after the built-in help command.
      if (command.name === 'help') continue;
      lines.push(...command.help(context));
    }
    lines.push('help                                display this help');
    lines.push('Use double quotes for spaces. # at line start is a comment. EOF exits.');
    return lines;
  }
}
