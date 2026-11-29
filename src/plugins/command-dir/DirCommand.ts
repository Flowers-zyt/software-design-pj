import { NumberValue } from '../../domain/NumberValue.js';
import type { Command, CommandContext } from '../../kernel/api.js';
import { helpLine } from '../../kernel/api.js';
import { DirectoryListingFormatter } from './DirectoryListingFormatter.js';

/** Command plugin: list the CLI process working directory via the adapter port. */
export class DirCommand implements Command {
  readonly name = 'dir';
  help(): readonly string[] { return [helpLine('dir', 'list current working directory')]; }
  execute(context: CommandContext, args: readonly string[]): readonly string[] {
    NumberValue.count(args, 0, 0, 'dir');
    return new DirectoryListingFormatter().format(context.services.directories.list('.'));
  }
}
