import assert from 'node:assert/strict';
import { Editor } from '../src/application/Editor.js';
import { CommandDispatcher } from '../src/cli/CommandDispatcher.js';
import { SvgXmlCodec } from '../src/infrastructure/SvgXmlCodec.js';
import { PluginHost } from '../src/kernel/PluginHost.js';
import { PluginRegistry } from '../src/kernel/PluginRegistry.js';
import type { DirectoryEntry, DirectoryReader } from '../src/kernel/DirectoryReader.js';
import type { HostServices } from '../src/kernel/HostServices.js';
import type { Plugin } from '../src/kernel/Plugin.js';
import type { FileStore } from '../src/application/ports/FileStore.js';
import type { SvgCodec } from '../src/application/ports/SvgCodec.js';
import { BuiltinPlugin } from '../src/plugins/builtin/BuiltinPlugin.js';
import { MemoryFileStore } from './MemoryFileStore.js';

export class EmptyDirectoryReader implements DirectoryReader {
  list(): readonly DirectoryEntry[] { return []; }
}

export interface TestEnvironmentOptions {
  readonly plugins?: readonly Plugin[];
  readonly files?: FileStore;
  readonly codec?: SvgCodec;
  readonly directories?: DirectoryReader;
  readonly includeBuiltin?: boolean;
}

/** Small composition root used by every test; exercises the real registration path. */
export class TestEnvironment {
  readonly registry: PluginRegistry;
  readonly codec: SvgCodec;
  readonly files: FileStore;
  readonly editor: Editor;
  readonly services: HostServices;
  readonly host: PluginHost;
  readonly dispatcher: CommandDispatcher;
  readonly messages: string[] = [];

  constructor(options: TestEnvironmentOptions = {}) {
    this.registry = new PluginRegistry();
    this.codec = options.codec ?? new SvgXmlCodec(this.registry);
    this.files = options.files ?? new MemoryFileStore();
    this.editor = new Editor(this.files, this.codec);
    this.services = {
      directories: options.directories ?? new EmptyDirectoryReader(),
      events: this.editor.events,
    };
    this.host = new PluginHost(this.registry, this.services, line => this.messages.push(line));
    if (options.includeBuiltin !== false) {
      assert.equal(this.host.install(new BuiltinPlugin()), true, this.messages.join('\n'));
    }
    for (const plugin of options.plugins ?? []) {
      assert.equal(this.host.install(plugin), true, this.messages.join('\n'));
    }
    this.dispatcher = new CommandDispatcher(this.registry, this.editor, this.services);
  }

  get cli(): CommandDispatcher { return this.dispatcher; }
}
