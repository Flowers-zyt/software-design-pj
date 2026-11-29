import { Editor } from './application/Editor.js';
import { activateDefaultPlugins } from './assembly/DefaultAssembly.js';
import { CommandDispatcher } from './cli/CommandDispatcher.js';
import { Repl } from './cli/Repl.js';
import { NodeDirectoryReader } from './host/NodeDirectoryReader.js';
import { loadPluginConfig } from './host/PluginConfigLoader.js';
import { PluginHost } from './kernel/PluginHost.js';
import { PluginRegistry } from './kernel/PluginRegistry.js';
import { NodeFileStore } from './infrastructure/NodeFileStore.js';
import { SvgXmlCodec } from './infrastructure/SvgXmlCodec.js';

const registry = new PluginRegistry();
const editor = new Editor(new NodeFileStore(), new SvgXmlCodec(registry));
const services = { directories: new NodeDirectoryReader(), events: editor.events };
const report = (line: string): void => { process.stdout.write(`${line}\n`); };
const host = new PluginHost(registry, services, report);

const args = process.argv.slice(2);
const configPosition = args.indexOf('--config');
if (configPosition >= 0) {
  const configPath = args[configPosition + 1];
  if (configPath === undefined) {
    report('error: invalid plugin config');
    activateDefaultPlugins(host, false);
  } else if (!(await loadPluginConfig(configPath, host, report))) {
    // An invalid configuration falls back to the built-in capability set.
    activateDefaultPlugins(host, false);
  }
} else {
  activateDefaultPlugins(host, !args.includes('--no-optional-plugins'));
}

const repl = new Repl(new CommandDispatcher(registry, editor, services));
await repl.run(process.stdin, process.stdout, Boolean(process.stdin.isTTY));
