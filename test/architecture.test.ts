import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import ts from 'typescript';

const SRC = resolve('src');

/** Returns the absolute directories a source file may import from, by layer. */
function allowedRoots(file: string): readonly string[] {
  const normalized = file.replaceAll('\\', '/');
  const local = dirname(resolve(SRC, file));
  if (normalized.startsWith('domain/')) return [local];
  if (normalized.startsWith('kernel/')) return [local, resolve(SRC, 'domain')];
  if (normalized.startsWith('application/')) return [local, resolve(SRC, 'domain'), resolve(SRC, 'kernel')];
  if (normalized.startsWith('infrastructure/')) {
    return [local, resolve(SRC, 'domain'), resolve(SRC, 'kernel'), resolve(SRC, 'application')];
  }
  if (normalized.startsWith('cli/')) return [local, resolve(SRC, 'application'), resolve(SRC, 'kernel')];
  if (normalized.startsWith('host/')) return [local, resolve(SRC, 'kernel'), resolve(SRC, 'application'), resolve(SRC, 'domain')];
  if (normalized.startsWith('plugins/')) {
    const [, , plugin] = normalized.split('/');
    return [local, resolve(SRC, 'domain'), resolve(SRC, 'kernel'), resolve(SRC, 'plugins', plugin!)];
  }
  return [SRC]; // main.ts and assembly: composition root
}

function externalAllowed(file: string, specifier: string): boolean {
  const normalized = file.replaceAll('\\', '/');
  if (normalized.startsWith('domain/') || normalized.startsWith('kernel/') ||
      normalized.startsWith('application/') || normalized.startsWith('plugins/')) return false;
  if (normalized.startsWith('infrastructure/')) return specifier === '@xmldom/xmldom' || specifier.startsWith('node:');
  if (normalized.startsWith('cli/') || normalized.startsWith('host/')) return specifier.startsWith('node:');
  return false;
}

test('production modules obey plugin-era dependency boundaries and one-class-per-file convention', () => {
  const files = readdirSync('src', { recursive: true })
    .filter((file): file is string => typeof file === 'string' && file.endsWith('.ts'));
  let classes = 0;
  for (const file of files) {
    const path = resolve(SRC, file);
    const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
    const declarations = source.statements.filter(ts.isClassDeclaration);
    assert.ok(declarations.length <= 1, file);
    for (const declaration of declarations) {
      classes++;
      assert.equal(declaration.name?.text, basename(path, '.ts'), file);
    }
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      const specifier = statement.moduleSpecifier.text;
      if (!specifier.startsWith('.')) {
        assert.ok(externalAllowed(file, specifier), `external dependency: ${file} -> ${specifier}`);
        continue;
      }
      const target = resolve(dirname(path), specifier.replace(/\.js$/u, '.ts'));
      const roots = allowedRoots(file);
      assert.ok(roots.some(root => target === root || target.startsWith(`${root}\\`) || target.startsWith(`${root}/`)),
        `outward dependency: ${file} -> ${specifier}`);
      if (file.replaceAll('\\', '/').startsWith('plugins/') && target.includes(`${resolve(SRC, 'kernel')}`)) {
        assert.equal(basename(target), 'api.ts', `plugin must import only the public kernel API: ${file} -> ${specifier}`);
      }
    }
  }
  assert.ok(classes >= 40, `expected class-based implementation; found ${classes}`);
});
