#!/usr/bin/env node
/**
 * Generate docs/metrics from git history.
 *
 * Usage:
 *   node scripts/metrics.mjs                 # final -> working tree
 *   node scripts/metrics.mjs --to HEAD       # final -> a committed revision
 *   node scripts/metrics.mjs --from final --to p2
 *
 * The script never edits source files. Line counts are non-blank physical
 * lines; cyclomatic complexity is counted from the TypeScript AST.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = name => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const fromRev = option('--from') ?? 'final';
const toRev = option('--to');
const toLabel = option('--label') ?? toRev ?? 'working tree';

function git(...command) {
  return execFileSync('git', command, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function gitFiles(rev) {
  return git('ls-tree', '-r', '--name-only', rev, '--', 'src')
    .split('\n')
    .filter(file => file.endsWith('.ts'));
}

function workingFiles() {
  return readdirSync(join(ROOT, 'src'), { recursive: true })
    .filter(file => typeof file === 'string' && file.endsWith('.ts'))
    .map(file => `src/${file.replaceAll('\\', '/')}`);
}

function readRev(rev, file) {
  return git('show', `${rev}:${file}`);
}

function classify(file) {
  if (file.startsWith('src/plugins/')) return 'plugin';
  if (file === 'src/main.ts' || file.startsWith('src/host/') || file.startsWith('src/assembly/')) return 'assembly';
  return 'kernel';
}

const RESPONSIBILITIES = {
  'src/main.ts': 'Composition root: registry, editor, services, assembly selection, REPL startup',
  'src/assembly/DefaultAssembly.ts': 'Code assembly (mode A) of builtin and optional plugins',
  'src/host/PluginConfigLoader.ts': 'Config assembly (mode B): parse, resolve, import, instantiate; failure reports',
  'src/host/NodeDirectoryReader.ts': 'Filesystem adapter for the dir command port',
  'src/kernel/api.ts': 'Public plugin API surface (four extension points and safe helpers)',
  'src/kernel/PluginHost.ts': 'Shared install path: staging, duplicate/manifest checks, rollback',
  'src/kernel/PluginRegistry.ts': 'Live registry and dispatch lookups for commands, shapes, decorators, handlers',
  'src/kernel/RegistrationSession.ts': 'Per-plugin staging of registrations',
  'src/kernel/PluginMetadata.ts': 'Manifest contribution types',
  'src/kernel/TreeFormatter.ts': 'Structural-tree renderer that appends decorator labels',
  'src/kernel/EditCommand.ts': 'Transactional edit base class used by command plugins',
  'src/kernel/HelpText.ts': 'Two-column help line formatting helper',
  'src/kernel/DirectoryReader.ts': 'Adapter port for directory listings',
  'src/kernel/Command.ts': 'Command extension point and command context',
  'src/kernel/ShapeProvider.ts': 'Shape extension point',
  'src/kernel/TreeDecorator.ts': 'Tree decorator extension point',
  'src/kernel/AttributeHandler.ts': 'Attribute-handler extension point',
  'src/kernel/EditorApi.ts': 'Application facade published to plugins',
  'src/kernel/EditorEvents.ts': 'Editor baseline/change events',
  'src/kernel/HostServices.ts': 'Host capabilities handed to plugins',
  'src/kernel/Plugin.ts': 'Plugin lifecycle contract',
  'src/kernel/ExtensionRegistryView.ts': 'Read-only registry view used by commands',
  'src/kernel/ShapeCatalog.ts': 'Read-side shape catalog port used by the SVG codec',
  'src/application/Editor.ts': 'Editor facade, IO barrier and event emission',
  'src/application/CommandHistory.ts': 'Undo/redo stack and one-edit-one-unit transaction',
  'src/application/HistoryEntry.ts': 'Immutable before/after snapshots',
  'src/infrastructure/SvgXmlCodec.ts': 'SVG XML encode/decode through the shape catalog',
  'src/infrastructure/NodeFileStore.ts': 'Atomic UTF-8 file adapter',
  'src/infrastructure/SvgTransform.ts': 'Import-only translate/uniform-scale normalization',
  'src/cli/CommandDispatcher.ts': 'Registry-based command dispatch and error formatting',
  'src/cli/Repl.ts': 'Readline REPL',
  'src/cli/Tokenizer.ts': 'Double-quoted command tokenizer',
};
const BY_BASENAME = {
  BuiltinPlugin: 'Builtin plugin: registers Phase 1 shapes and commands',
  Box: 'Composite box shape (g + rect + text) with invariant hooks',
  BoxShapeProvider: 'Box ShapeProvider: create, read-back validation and creation message',
  BoxAttributeHandler: 'Box AttributeHandler: fill and label semantics',
  BoxTypeDecorator: 'Tree decorator adding (box)',
  BoxShapePlugin: 'Box plugin entry: shape, attributes and decorator',
  ModifiedStarDecorator: 'Dirty-star decorator state machine',
  ModifiedStarPlugin: 'modified-star plugin entry',
  StatsCommand: 'stats command implementation',
  StatsCommandPlugin: 'stats command plugin entry',
  DirCommand: 'dir command implementation',
  DirCommandPlugin: 'dir command plugin entry',
  DirectoryListingFormatter: 'Deterministic dir line formatting and sorting',
};

function responsibility(file) {
  if (RESPONSIBILITIES[file]) return RESPONSIBILITIES[file];
  const name = file.split('/').at(-1).replace(/\.ts$/u, '');
  if (BY_BASENAME[name]) return BY_BASENAME[name];
  const domain = {
    Shape: 'Abstract shape protocol (geometry, styles, copy, XML tag)',
    Group: 'Composite container with structural invariants',
    SvgDocument: 'Document tree, lookup, structural edits and clone',
    Point: '2D coordinate value object',
    NumberValue: 'Numeric parsing and validation',
    Rectangle: 'Rectangle shape', Circle: 'Circle shape', Ellipse: 'Ellipse shape',
    Line: 'Line shape', Text: 'Text shape',
  };
  if (domain[name]) return domain[name];
  if (file.endsWith('Provider.ts') && file.includes('/shapes/')) return 'Builtin shape provider registration';
  if (file.startsWith('src/plugins/builtin/commands/')) return 'Builtin command implementation';
  if (file.startsWith('src/kernel/')) return 'Kernel extension-point or registry file';
  if (file.startsWith('src/domain/')) return 'Domain abstraction';
  if (file.startsWith('src/application/ports/')) return 'Application port declaration';
  return classify(file) === 'kernel' ? 'Kernel module' : 'Assembly module';
}

function complexity(path, source) {
  const tree = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  let value = 1;
  const visit = node => {
    switch (node.kind) {
      case ts.SyntaxKind.IfStatement:
      case ts.SyntaxKind.ForStatement:
      case ts.SyntaxKind.ForInStatement:
      case ts.SyntaxKind.ForOfStatement:
      case ts.SyntaxKind.WhileStatement:
      case ts.SyntaxKind.DoStatement:
      case ts.SyntaxKind.CatchClause:
      case ts.SyntaxKind.ConditionalExpression:
        value++;
        break;
      case ts.SyntaxKind.CaseClause:
        if (node.expression) value++;
        break;
      case ts.SyntaxKind.BinaryExpression:
        if ([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) value++;
        break;
      default:
        break;
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return value;
}

function measure(files, read) {
  return new Map(files.map(file => {
    const source = read(file);
    return [file, { lines: source.split(/\r?\n/u).filter(line => line.trim()).length, complexity: complexity(file, source) }];
  }));
}

const before = measure(gitFiles(fromRev), file => readRev(fromRev, file));
const after = measure(toRev ? gitFiles(toRev) : workingFiles(), file => toRev ? readRev(toRev, file) : readFileSync(join(ROOT, file), 'utf8'));
const allFiles = [...new Set([...before.keys(), ...after.keys()])].sort();

const categories = ['kernel', 'assembly', 'plugin'];
const totals = {
  before: { lines: 0, complexity: 0 },
  after: { lines: 0, complexity: 0 },
  delta: { lines: 0, complexity: 0 },
};
const categoryTotals = Object.fromEntries(categories.map(category => [category, {
  before: { lines: 0, complexity: 0 }, after: { lines: 0, complexity: 0 }, delta: { lines: 0, complexity: 0 },
}]));
const files = allFiles.map(file => {
  const category = classify(file);
  const previous = before.get(file) ?? { lines: 0, complexity: 0 };
  const current = after.get(file) ?? { lines: 0, complexity: 0 };
  const entry = {
    path: file, category, responsibility: responsibility(file),
    before: previous, after: current,
    delta: { lines: current.lines - previous.lines, complexity: current.complexity - previous.complexity },
  };
  for (const key of ['lines', 'complexity']) {
    totals.before[key] += previous[key];
    totals.after[key] += current[key];
  }
  for (const key of ['lines', 'complexity']) categoryTotals[category].before[key] += previous[key];
  for (const key of ['lines', 'complexity']) categoryTotals[category].after[key] += current[key];
  return entry;
});
for (const key of ['lines', 'complexity']) {
  totals.delta[key] = totals.after[key] - totals.before[key];
  for (const category of categories) categoryTotals[category].delta[key] = categoryTotals[category].after[key] - categoryTotals[category].before[key];
}

const vscodeFiles = ['vscode-svg-explorer/src', 'vscode-svg-explorer/test'].flatMap(directory => {
  try {
    return readdirSync(join(ROOT, directory), { recursive: true })
      .filter(file => typeof file === 'string' && file.endsWith('.ts'))
      .map(file => `${directory}/${file.replaceAll('\\', '/')}`);
  } catch { return []; }
}).sort();
const vscode = vscodeFiles.map(file => {
  const source = readFileSync(join(ROOT, file), 'utf8');
  return { path: file, lines: source.split(/\r?\n/u).filter(line => line.trim()).length, complexity: complexity(file, source) };
});

const report = {
  generatedFrom: fromRev,
  generatedTo: toLabel,
  scope: 'CLI src/**/*.ts; tests, dependencies, build output and docs excluded',
  lineDefinition: 'non-blank physical lines',
  complexityDefinition: '1 + if/for/while/do/catch/case/ternary/&&/||/?? nodes in the TypeScript AST',
  totals: { ...totals, categories: categoryTotals },
  files,
  vscode: { scope: 'VSCode extension, listed separately and excluded from CLI deltas', files: vscode },
};

mkdirSync(join(ROOT, 'docs/metrics'), { recursive: true });
writeFileSync(join(ROOT, 'docs/metrics/metrics.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');

const table = rows => rows.map(row => `| ${row.join(' | ')} |`).join('\n');
const md = [
  '# Phase 2 metrics',
  '',
  `Generated by \`node scripts/metrics.mjs\` from git revision \`${fromRev}\` to \`${toLabel}\`.`,
  'Do not edit the numbers by hand; rerun the script after changes.',
  '',
  `Scope: ${report.scope}. Lines are ${report.lineDefinition}; complexity is ${report.complexityDefinition}.`,
  '',
  '## CLI totals',
  '',
  '| Category | Lines final | Lines p2 | Δ Lines | Complexity final | Complexity p2 | Δ Complexity |',
  '|---|---:|---:|---:|---:|---:|---:|',
  ...categories.map(category => {
    const value = categoryTotals[category];
    return `| ${category} | ${value.before.lines} | ${value.after.lines} | ${value.delta.lines} | ${value.before.complexity} | ${value.after.complexity} | ${value.delta.complexity} |`;
  }),
  `| **total** | **${totals.before.lines}** | **${totals.after.lines}** | **${totals.delta.lines}** | **${totals.before.complexity}** | **${totals.after.complexity}** | **${totals.delta.complexity}** |`,
  '',
  '## CLI files and responsibilities',
  '',
  '| File | Category | Responsibility | Lines final | Lines p2 | Δ Lines | Complexity final | Complexity p2 | Δ Complexity |',
  '|---|---|---|---:|---:|---:|---:|---:|---:|',
  ...files.map(file => `| \`${file.path}\` | ${file.category} | ${file.responsibility} | ${file.before.lines} | ${file.after.lines} | ${file.delta.lines} | ${file.before.complexity} | ${file.after.complexity} | ${file.delta.complexity} |`),
  '',
  '## VSCode extension (separate, not part of CLI deltas)',
  '',
  vscode.length ? table([
    ['File', 'Lines', 'Complexity'],
    ['---', '---:', '---:'],
    ...vscode.map(file => [`\`${file.path}\``, String(file.lines), String(file.complexity)]),
  ]) : '_No extension files found when this report was generated._',
  '',
  '## Reading the delta',
  '',
  'The kernel grows because it now owns the extension-point interfaces, registry, host validation and loader-facing ports.',
  'The builtin Phase 1 implementation moved from the kernel/application command folders into `src/plugins/builtin`; line counts therefore move between the kernel and plugin categories rather than disappearing.',
  'The VSCode extension is intentionally excluded from the CLI comparison.',
  '',
].join('\n');
writeFileSync(join(ROOT, 'docs/metrics/metrics.md'), md, 'utf8');

console.log(`metrics: ${fromRev} -> ${toLabel}`);
console.log(`CLI lines ${totals.before.lines} -> ${totals.after.lines} (${totals.delta.lines >= 0 ? '+' : ''}${totals.delta.lines})`);
console.log(`CLI complexity ${totals.before.complexity} -> ${totals.after.complexity} (${totals.delta.complexity >= 0 ? '+' : ''}${totals.delta.complexity})`);
console.log(`files: ${files.length}, vscode files: ${vscode.length}`);
