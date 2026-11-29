import type { EditorApi } from '../kernel/EditorApi.js';
import type { CommandContext } from '../kernel/Command.js';
import type { ExtensionRegistryView } from '../kernel/ExtensionRegistryView.js';
import type { HostServices } from '../kernel/HostServices.js';
import { Tokenizer } from './Tokenizer.js';

/** The only command-name dispatch point; it knows the registry, never concrete commands. */
export class CommandDispatcher {
  private readonly tokenizer = new Tokenizer();
  constructor(
    private readonly registry: ExtensionRegistryView,
    private readonly editor: EditorApi,
    private readonly services: HostServices,
  ) {}
  execute(line: string): readonly string[] {
    try {
      const tokens = this.tokenizer.parse(line);
      if (!tokens.length) return [];
      const name = tokens[0]!;
      const command = this.registry.command(name);
      if (!command) throw new Error(`unknown command: ${name}`);
      const context: CommandContext = { editor: this.editor, registry: this.registry, services: this.services };
      return command.execute(context, tokens.slice(1));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return [`error: ${message.replace(/[\r\n\u2028\u2029]+/gu, ' ')}`];
    }
  }
}
