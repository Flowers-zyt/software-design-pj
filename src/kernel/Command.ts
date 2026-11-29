import type { EditorApi } from './EditorApi.js';
import type { ExtensionRegistryView } from './ExtensionRegistryView.js';
import type { HostServices } from './HostServices.js';

/** Everything a command may use; commands never reach concrete host classes. */
export interface CommandContext {
  readonly editor: EditorApi;
  readonly registry: ExtensionRegistryView;
  readonly services: HostServices;
}

/** Extension point 2: one command, contributed by a plugin. */
export interface Command {
  readonly name: string;
  help(context: CommandContext): readonly string[];
  execute(context: CommandContext, args: readonly string[]): readonly string[];
}
