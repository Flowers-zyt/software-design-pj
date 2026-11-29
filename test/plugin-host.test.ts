import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AttributeHandler, AttributeUpdate } from '../src/kernel/api.js';
import type { Command, CommandContext, Plugin, PluginContext, PluginMetadata } from '../src/kernel/api.js';
import { TestEnvironment } from './TestEnvironment.js';

class FakeCommand implements Command {
  constructor(readonly name: string, private readonly output: readonly string[] = [`${name} ok`]) {}
  help(): readonly string[] { return [this.name]; }
  execute(_context: CommandContext): readonly string[] { return this.output; }
}

class MismatchPlugin implements Plugin {
  static readonly metadata: PluginMetadata = { name: 'mismatch-plugin', contributes: { commands: ['declared'] } };
  activate(context: PluginContext): void { context.registerCommand(new FakeCommand('actual')); }
}

class ThrowingPlugin implements Plugin {
  static readonly metadata: PluginMetadata = { name: 'throwing-plugin', contributes: { commands: ['partial'] } };
  activate(context: PluginContext): void {
    context.registerCommand(new FakeCommand('partial'));
    throw new Error('activation exploded');
  }
}

class DuplicatePlugin implements Plugin {
  static readonly metadata: PluginMetadata = { name: 'duplicate-plugin', contributes: { commands: ['init'] } };
  activate(context: PluginContext): void { context.registerCommand(new FakeCommand('init')); }
}

class NoMetadataPlugin implements Plugin {
  activate(context: PluginContext): void { context.registerCommand(new FakeCommand('ghost')); }
}

test('a manifest mismatch is reported and every staged registration is rolled back', () => {
  const env = new TestEnvironment();
  assert.equal(env.host.install(new MismatchPlugin()), false);
  assert.match(env.messages.at(-1)!, /^error: plugin manifest mismatch: mismatch-plugin \(declared: shapes=\[\] commands=\[declared\] decorators=\[\] attributes=\[\]; registered: shapes=\[\] commands=\[actual\] decorators=\[\] attributes=\[\]\)$/);
  assert.equal(env.registry.command('actual'), undefined);
  assert.deepEqual(env.cli.execute('actual'), ['error: unknown command: actual']);
});

test('activation failures and duplicate names leave no partial plugin behind', () => {
  const env = new TestEnvironment();
  assert.equal(env.host.install(new ThrowingPlugin()), false);
  assert.match(env.messages.at(-1)!, /^error: plugin failed to activate: throwing-plugin \(activation exploded\)$/);
  assert.equal(env.registry.command('partial'), undefined);

  assert.equal(env.host.install(new DuplicatePlugin()), false);
  assert.match(env.messages.at(-1)!, /^error: duplicate registration: commands\/init$/);
  assert.equal(env.registry.commands.filter(command => command.name === 'init').length, 1);
});

test('a plugin without metadata is rejected without changing the registry', () => {
  const env = new TestEnvironment();
  const before = env.registry.commands.length;
  assert.equal(env.host.install(new NoMetadataPlugin()), false);
  assert.match(env.messages.at(-1)!, /^error: plugin failed to activate: NoMetadataPlugin \(missing plugin metadata\)$/);
  assert.equal(env.registry.commands.length, before);
});

class FillHandler implements AttributeHandler {
  constructor(readonly name: string, readonly priority: number, private readonly message: string) {}
  handles(shape: { type: string }, attr: string): boolean { return shape.type === 'rect' && attr === 'fill'; }
  apply(update: AttributeUpdate): string {
    update.shape.set('fill', update.value);
    return this.message;
  }
}

class HandlerPlugin implements Plugin {
  static readonly metadata: PluginMetadata = { name: 'handler-plugin', contributes: { attributes: ['low', 'high'] } };
  activate(context: PluginContext): void {
    context.registerAttributeHandler(new FillHandler('low', 0, 'low handler'));
    context.registerAttributeHandler(new FillHandler('high', 10, 'high handler'));
  }
}

class FailingHandler implements AttributeHandler {
  readonly name = 'failing';
  handles(shape: { type: string }, attr: string): boolean { return shape.type === 'rect' && attr === 'fill'; }
  apply(update: AttributeUpdate): string {
    update.shape.set('fill', 'temporary');
    throw new Error('handler failed after partial change');
  }
}

class FailingHandlerPlugin implements Plugin {
  static readonly metadata: PluginMetadata = { name: 'failing-handler', contributes: { attributes: ['failing'] } };
  activate(context: PluginContext): void { context.registerAttributeHandler(new FailingHandler()); }
}

test('the highest-priority matching attribute handler wins', () => {
  const env = new TestEnvironment({ plugins: [new HandlerPlugin()] });
  env.cli.execute('init'); env.cli.execute('create rect r 0 0 1 1');
  assert.deepEqual(env.cli.execute('set r fill blue'), ['high handler']);
  assert.equal(env.editor.document.find('r').attributes().fill, 'blue');
});

test('a handler that throws after a partial change is rolled back with history intact', () => {
  const env = new TestEnvironment({ plugins: [new FailingHandlerPlugin()] });
  const cli = env.cli;
  cli.execute('init'); cli.execute('create rect r 0 0 1 1');
  const before = env.codec.encode(env.editor.document);
  assert.deepEqual(cli.execute('set r fill red'), ['error: handler failed after partial change']);
  assert.equal(env.codec.encode(env.editor.document), before);
  assert.equal(Object.hasOwn(env.editor.document.find('r').attributes(), 'fill'), false);
  assert.match(cli.execute('undo')[0]!, /^undone:/);
  assert.equal(env.editor.document.has('r'), false);
  assert.match(cli.execute('redo')[0]!, /^redone:/);
  assert.equal(env.editor.document.has('r'), true);
});
