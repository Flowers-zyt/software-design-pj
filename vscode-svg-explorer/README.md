# SVG Explorer (VS Code extension)

A minimal VS Code extension for the Phase 2 plugin-practice task:

- **A.1 File badge** — `.svg` files show the badge `[]` in the Explorer.
- **A.2 Native Outline** — open SVG source files show a nested element hierarchy
  in VS Code's built-in Outline view. Clicking an item navigates to that
  element's start tag.

The badge is UI-only: it does not rename files or change file contents. The
outline is backed by a small tolerant XML scanner, not a full SVG validator or
preview.

## Requirements

- Windows (commands below are PowerShell), Node.js 22
- VS Code 1.85 or newer

## Install and build

```powershell
cd "C:\Users\fan\Desktop\软件设计\vscode-svg-explorer"
npm install
npm run compile
npm test
```

`npm run compile` writes CommonJS JavaScript to `out/`, which is the folder
referenced by `main` in `package.json`.

## Run the extension

### Option 1: F5 (recommended)

1. Open the extension folder:

   ```powershell
   code "C:\Users\fan\Desktop\软件设计\vscode-svg-explorer"
   ```

2. Press **F5** and choose **Run Extension** if prompted. The checked-in
   `.vscode/launch.json` builds the extension first and opens an Extension
   Development Host.
3. In the new window, open
   `samples/example.svg` (File > Open File).

### Option 2: command line

```powershell
code --new-window --extensionDevelopmentPath="C:\Users\fan\Desktop\软件设计\vscode-svg-explorer" "C:\Users\fan\Desktop\软件设计\vscode-svg-explorer"
```

Then open `samples/example.svg` in that new window. The `code` command must be
on `PATH`; if it is not, use F5 instead.

## Try A.1: the `[]` badge

1. In the Extension Development Host, open the Explorer view.
2. Expand `samples`. `example.svg` and `broken.svg` show `[]` to the right of
   their names; `notes.txt`, `README.md`, the `samples` folder, and the
   `assets` subfolder do not.
3. Hover a decorated file: the tooltip is `SVG file`.
4. Edit and save an SVG. The badge remains and the file name/content is
   unchanged — the decoration is only Explorer UI metadata.

The predicate is case-insensitive (`EXAMPLE.SVG` also matches). The provider
also checks the entry type so a directory whose name happens to end in `.svg`
is not decorated.

## Try A.2: the native Outline

1. Open `samples/example.svg` in the Extension Development Host.
2. Open the Outline view with **View > Open View... > Outline** (in recent VS
   Code versions it is also the lower section of the Explorer).
3. Expand the tree. It mirrors the document, for example:

   ```text
   svg
   ├── title#title
   ├── g#flowchart
   │   ├── g#start
   │   │   ├── rect#start-box
   │   │   └── text
   │   ├── line#arrow-1
   │   └── g#decision
   │       ├── polygon#decision-shape
   │       └── text
   └── text
   ```

   Elements with an `id` use `tag#id`; elements without one use just `tag`.
   Namespace prefixes are stripped for display.
4. Click `rect#start-box`. The editor navigates to and selects the start tag on
   line 7 of `example.svg`.
5. Edit the document (for example, add another `<g>`). The Outline refreshes
   automatically after the document changes.
6. To see the malformed-input behavior, open `samples/broken.svg`. Its
   incomplete XML makes the Outline empty; the extension stays alive and the
   Outline recovers after the XML is completed. No dialog or crash occurs.

## Unit tests

```powershell
cd "C:\Users\fan\Desktop\软件设计\vscode-svg-explorer"
npm test
```

The tests use Node's built-in `node:test` runner with `tsx`:

- `test/outline.test.ts` — nested containers, id-less elements,
  `tag#id` labels, quote variants, offsets/line mapping (including CRLF),
  self-closing tags, comments/processing instructions/DOCTYPE/CDATA skipping,
  re-parsing after edits, and clear errors for incomplete XML.
- `test/paths.test.ts` — `isSvgPath` true/false cases.

The parser (`src/SvgOutlineParser.ts`) and path predicate (`src/paths.ts`) do
not import `vscode`, so these tests run without a VS Code host.

## Project layout

```text
src/
  extension.ts                 activate/deactivate + provider registration
  SvgFileDecorationProvider.ts Explorer badge provider
  SvgOutlineProvider.ts        Outline/DocumentSymbol conversion
  SvgOutlineParser.ts          pure tolerant XML outline parser
  positions.ts                 pure offset -> line/character mapping
  paths.ts                     pure isSvgPath predicate
samples/example.svg            valid, nested sample
samples/broken.svg             intentionally incomplete sample
samples/notes.txt              non-SVG file (manual badge check)
samples/assets/readme.txt      file in a subdirectory (manual badge check)
test/                          node:test unit tests (no vscode import)
```

`activate()` registers the providers with
`vscode.window.registerFileDecorationProvider` and
`vscode.languages.registerDocumentSymbolProvider` for
`{ scheme: 'file', pattern: '**/*.svg' }`, and pushes both disposables into
`context.subscriptions`.

## Parser error behavior

`SvgOutlineParser.parse()` throws `SvgParseError` (with an `offset`) for:

- unterminated comments, processing instructions, CDATA or declarations;
- mismatched or unexpected closing tags;
- elements still open at end of input;
- multiple top-level elements;
- unterminated/malformed start or closing tags.

`SvgOutlineProvider` catches every parse error and returns `[]`, which clears
the native Outline. It never lets a malformed document crash the extension.

## Known limitations

- The Outline only applies to `.svg` documents on the `file:` scheme; untitled
  buffers and non-file (virtual/remote) documents are intentionally ignored.
- The scanner is tolerant but not a full XML/SVG validator: it does not resolve
  namespaces or entities, does not enforce SVG semantics, and requires exactly
  one top-level element.
- While XML is incomplete the Outline is empty (by design); there are no error
  markers or diagnostics.
- Symbol kinds are a heuristic: elements with children use `Object`, leaves use
  `Field`. Names are display labels only, not SVG validation.
- No SVG preview, rendering, or full document validation is implemented.
- The Explorer badge is supplied by a `FileDecorationProvider`; it does not
  change the file icon, file name, or contents. Directory filtering uses
  `vscode.workspace.fs.stat`, and if that call fails the path-based badge is
  kept.
