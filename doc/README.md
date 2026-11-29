# PJ1 Phase 2 项目文档

本项目在 PJ1 Phase 1 的 CLI SVG 编辑器上完成插件实践与插件式重构，包含 **VSCode 扩展** 与 **可装配 CLI 内核** 两部分。仓库：<https://github.com/Flowers-zyt/software-design-pj>；Phase 1 版本标签 `final`，Phase 2 版本标签 `p2`。原始要求见 [phase_cli_2.md](../phase_cli_2.md)，Phase 1 语义见 [phase_cli_1.md](../phase_cli_1.md)。

```sh
npm ci
npm run check                     # 严格类型检查 + 全部测试 + 正式构建
npm run cli                       # 方式 A：默认代码装配（全部插件）
npm run cli -- --config plugins.config.json   # 方式 B：配置装配
npm run cli -- --no-optional-plugins         # Phase 1 最小装配，用于基线比较
npm run metrics                   # 从 git 历史重新生成 docs/metrics/
```

输入以 EOF 结束；交互模式提示符为 `svg>`，`help` 列出当前装配实际加载的命令。VSCode 扩展的安装与演示见第一部分。

---

## 一、VSCode 插件实践

### 1. 扩展源码、安装与启动

扩展位于 [`vscode-svg-explorer/`](../vscode-svg-explorer/)，不加入 CLI 的类型检查与构建，避免两套运行环境互相污染。

```powershell
cd vscode-svg-explorer
npm install
npm run compile
code --extensionDevelopmentPath="$PWD" samples
```

也可以在 VSCode 中打开 `vscode-svg-explorer/`，按 `F5` 启动 Extension Development Host。`samples/example.svg` 是带嵌套分组、有 id 与无 id 元素的示例；`samples/broken.svg` 用于验证不完整 XML。运行扩展单元测试：

```powershell
cd vscode-svg-explorer
npm test
```

扩展源码与职责：

| 文件 | 职责 |
|---|---|
| `src/extension.ts` | `activate()` 中注册两个 provider，并把 `Disposable` 交给 `context.subscriptions` |
| `src/SvgFileDecorationProvider.ts` | 仅为 `.svg` 文件返回 `{ badge: '[]', tooltip: 'SVG file' }` |
| `src/paths.ts` | 纯函数 `isSvgPath()`，不依赖 VSCode，便于测试 |
| `src/SvgOutlineParser.ts` | 容错 XML 扫描器，输出带源码偏移的 `OutlineNode` 树 |
| `src/SvgOutlineProvider.ts` | 把 `OutlineNode` 适配成 `vscode.DocumentSymbol`，偏移换算成 `Range` |
| `src/positions.ts` | offset → line/character 的纯函数 |
| `test/` | 大纲嵌套、无 id、无自闭合、注释、不完整 XML、路径判定测试 |

### 2. A.1 文件标记

`SvgFileDecorationProvider.provideFileDecoration(uri)` 只处理 `scheme === 'file'` 且路径大小写不敏感地以 `.svg` 结尾的 URI，返回固定的 `[]` badge。非 SVG 文件和目录返回 `undefined`，因此 VSCode 不绘制标记。文件名、文件内容和资源管理器排序都不受影响；扩展只提供界面附加信息。

![SVG 文件标记的真实运行效果](images/vscode-svg-badge.png)

*图 1：Extension Development Host 中 `example.svg` 显示 `[]`，`README.md`、`broken.svg` 与目录按各自规则显示（`broken.svg` 也是 SVG，因此同样有标记；普通文本和目录没有）。*

### 3. A.2 SVG 大纲

`SvgOutlineParser` 顺序扫描文本，记录每个元素的开始/结束偏移，维护元素栈，生成与 XML 嵌套一致的树。节点显示名为 `标签名#id`，没有 id 时只显示 `标签名`；`selectionRange` 是开始标签的范围，因此点击大纲会定位到该元素源码行。VSCode 在文档变化后重新调用 `provideDocumentSymbols`，大纲随之更新。

不完整 XML（未闭合元素、未结束注释、标签不匹配、多个根元素）由解析器抛出 `SvgOutlineError`；provider 捕获后返回空数组，让 VSCode 清空大纲。扩展本身不抛出到宿主，也不会崩溃。

![SVG 大纲与源码定位的真实运行效果](images/vscode-svg-outline.png)

*图 2：打开 `example.svg` 后，VSCode 原生符号树由本扩展的 `DocumentSymbolProvider` 生成：`svg` → `title#title`、`g#flowchart` → `g#start`/`rect#start-box`/`text`、`line#arrow-1`、`g#decision`/`polygon#decision-shape` 等，有 id 显示 `tag#id`，无 id 只显示 `tag`。该树与原生 Outline 面板使用同一 provider；本机 VS Code 1.147 工作台的 Explorer 未渲染 Outline 面板（该版本仍保留“要点在大纲视图上”命令并标记视图启用），因此截图使用 `Ctrl+Shift+O` 的原生符号树作为可运行证据。*

![选中符号后的源码定位](images/vscode-svg-outline-position.png)

*图 3：在符号树中选择 `text` 后，编辑器定位到第 8 行对应源码（面包屑显示 `svg > g#flowchart > g#start > text`）；`rect#start-box` 等方法相同，`selectionRange` 指向开始标签。*

![不完整 XML 时大纲清空而不崩溃](images/vscode-svg-broken.png)

*图 4：打开 `broken.svg`（`<text>` 未闭合）后，符号树显示“没有编辑器符号”，扩展没有崩溃；provider 捕获 `SvgParseError` 并返回空数组，从而清空大纲。*

### 4. A.3 VSCode 与插件的职责，以及注册—调用过程

| 角色 | 职责 |
|---|---|
| VSCode | 提供窗口、资源管理器、原生 Outline 视图、文档模型和事件循环；决定何时渲染、何时刷新；负责把 provider 返回值画成 badge 或树节点 |
| 扩展 | 在 `activate()` 中向 VSCode **注册** provider；实现纯查询函数；维护自己的解析逻辑；不直接操作 Explorer 或 Outline 的 DOM，也不修改文档 |
| URI / TextDocument | VSCode 拥有的输入对象；扩展只读 |

注册与调用过程：

1. 扩展激活（`onStartupFinished`）→ `activate(context)`。
2. `window.registerFileDecorationProvider(new SvgFileDecorationProvider())`：VSCode 保存 provider，返回 `Disposable`。
3. `languages.registerDocumentSymbolProvider({ pattern: '**/*.svg' }, new SvgOutlineProvider())`：VSCode 保存 provider。
4. Explorer 需要绘制某个资源时调用 `provideFileDecoration(uri)`；大纲视图需要内容或文档变化时调用 `provideDocumentSymbols(document, token)`。
5. 扩展返回纯数据（`FileDecoration` / `DocumentSymbol[]`）；VSCode 负责渲染、缓存、刷新和定位。扩展不调用 VSCode 的绘制 API。

这是典型的**框架调用插件**（Hollywood principle）：控制流在 VSCode，扩展只填充扩展点；扩展不拥有事件循环。

### 5. 文件装饰与经典 Decorator、Adapter 的对应关系和差异

**与 Decorator 的共同点。** 文件装饰在不修改被装饰对象（文件、URI、文件内容）的前提下，附加一层界面表现，客户端仍然按资源本身使用它；这符合 Decorator “动态增加职责、不改变原对象” 的意图。若把 Explorer 的每个资源看作组件，`[]` 是运行时附加的装饰信息。

**与经典 Decorator 的差异。**

- 经典 Decorator 通常是一个持有组件引用的包装对象，实现同一接口并把调用转发给内层，可层层嵌套、可在调用前后增加行为。这里没有包装 `File` 对象，`SvgFileDecorationProvider` 也不实现文件的接口，不转发文件操作。
- 装饰结果不是新的资源对象，而是 VSCode 在渲染阶段合并的**表现元数据**（badge、tooltip、颜色）；对象身份、文件名、内容都不变。
- 组合权在框架：VSCode 决定是否/何时调用 provider、如何合并多个 provider 的结果；扩展不能像 Decorator 链那样显式控制顺序。
- 因而它更接近 **Provider/Strategy + Adapter**：provider 是可替换策略，返回值被 VSCode 适配成 Explorer 的装饰模型；与 Decorator 只在“透明附加职责”这一设计意图上对应。

**与 Adapter 的对应。** `SvgFileDecorationProvider` 把 VSCode 的 `Uri` 输入适配成 `FileDecoration` 输出；`SvgOutlineProvider` 把扩展内部的 `OutlineNode` 树适配成 VSCode 的 `DocumentSymbol` 树。VSCode 本身再把 `DocumentSymbol` 适配成大纲视图的行。适配器不改变被适配对象，只转换接口/表示，这与本扩展的只读定位一致。扩展没有使用经典 Decorator 的包装继承结构，也没有把 VSCode 的 UI 类型泄漏进解析器。

### 6. Phase 1 解析、模型和遍历代码的复用评估

| Phase 1 模块 | 可否直接复用 | 原因 |
|---|---|---|
| `SvgXmlCodec`（`@xmldom/xmldom` 解析） | 否（直接） | 它要求完整、合法的 SVG，遇不完整 XML 直接抛错；读入时补 id、归一化 transform、拒绝未知元素，且 `SvgDocument` 不保留源码偏移，无法满足大纲的“编辑中输入不完整暂时清空、点击定位源码”的要求 |
| `Shape` / `Group` / `SvgDocument` 模型 | 部分概念可复用 | 节点名、`id` 规则、父子关系和深度优先遍历思路一致；但扩展只需要 `tag/id/offset/children` 的轻量只读树，引入整个领域模型和 Node 依赖会增大打包体积，且模型构造会修改/规范化文档，不适合只读大纲 |
| 命令遍历、树渲染 | 否 | `TreeFormatter` 面向 CLI 文本树与装饰器，输出不含源码位置；VSCode 需要 `DocumentSymbol`/`Range` |
| `Tokenizer`、文件/历史适配器 | 否 | 与 VSCode 文档模型和扩展宿主无关 |

复用结论：**解析器的“标签 + id + 嵌套”规则和深度优先遍历思想可以复用，代码本身不复用**；`SvgOutlineParser` 是面向编辑中文本的容错解析器，不依赖 CLI 的 xmldom、文件系统或领域对象。若未来做 SVG 图形预览，可以在扩展侧打包 `domain` + 只读 `SvgCodec`，复用模型和遍历；当前大纲不需要，未强行复用。

---

## 二、CLI 插件式重构

### 1. 重构前后的模块依赖

Phase 1 的依赖图（节选；完整版见 [architecture.puml](architecture.puml)）：

```plantuml
@startuml
skinparam componentStyle rectangle
component "main.ts\ncomposition root" as Main
component "cli\nTokenizer / Dispatcher / Repl" as CLI
component "application\nEditor / Commands / History" as App
component "application/ports\nFileStore / SvgCodec" as Ports
component "domain\nShape / Group / SvgDocument" as Domain
component "infrastructure\nNodeFileStore / SvgXmlCodec" as Infra
Main --> CLI
Main --> App
Main --> Infra
CLI --> App
App --> Domain
App --> Ports
Infra ..> Ports : implements
Infra --> Domain
@enduml
```

Phase 2 的依赖图（源文件 [architecture-phase2.puml](architecture-phase2.puml)）：

```plantuml
@startuml
skinparam componentStyle rectangle
component "main.ts\ncomposition root" as Main
component "assembly\nDefaultAssembly (mode A)" as Assembly
component "host\nPluginConfigLoader (mode B)\nNodeDirectoryReader" as Host
component "kernel/public API\nShapeProvider / Command /\nTreeDecorator / AttributeHandler\nPluginHost / PluginRegistry" as Kernel
component "domain\nShape / Group / SvgDocument" as Domain
component "application\nEditor / History" as App
component "infrastructure\nSvgXmlCodec / NodeFileStore" as Infra
component "cli\nDispatcher / Repl" as CLI
component "plugins\nbuiltin / stats / dir / box / star" as Plugins
Main --> Assembly
Main --> Host
Main --> Plugins : mode A activation
Main --> Kernel
Assembly --> Kernel
Assembly --> Plugins
Host --> Kernel
Host ..> Plugins : dynamic import (mode B)
Kernel --> Domain
App --> Domain
App --> Kernel
Infra --> Domain
Infra --> Kernel
CLI --> Kernel
Plugins --> Kernel : public api + extension points
Plugins --> Domain : public shape abstractions
@enduml
```

规则：`domain` 只依赖本目录；`kernel` 只依赖 `domain`；`plugins` 只依赖 `kernel/api.ts` 与 `domain`；`host`、`assembly`、`main` 才能依赖具体插件；加载器不导入任何插件包，只按字符串 `import()`。`test/architecture.test.ts` 对生产源码做 AST 检查，`test/plugin-manifest.test.ts` 检查插件清单与类元数据一致、加载器不含具体插件名。

### 2. 四个扩展点清单

| 扩展点 | 内核接口（文件） | 职责 | 内核调用位置（文件 / 函数） | 本阶段已有实现 | 禁用该扩展点时的行为 | 契约违反时的报错 / 回滚 |
|---|---|---|---|---|---|---|
| `ShapeProvider` | `src/kernel/ShapeProvider.ts` | 一种图形类型的创建、SVG 读回、读回校验、创建文案、help 行；`svgPriority` 决定同一 XML 标签的专用度 | `src/kernel/PluginRegistry.ts`：`createShape`、`fromSvg`、`validateRead`、`describeCreation`；由 `src/infrastructure/SvgXmlCodec.ts` 的 `readShape` 与 `src/plugins/builtin/commands/CreateCommand.ts` 的 `apply` 消费 | builtin 六种（`src/plugins/builtin/shapes/*Provider.ts`）；`box`（`src/plugins/shape-box/BoxShapeProvider.ts`） | 只剩 builtin 六种；`create box` → `error: unknown shape type: box (is the plugin loaded?)`；`<g data-kind="box">` 降级为普通 `g` | 未知类型报错；读回校验抛错则整次 `read` 失败并保留原文档；manifest 不一致/重复注册由 host 拒绝 |
| `Command` | `src/kernel/Command.ts` | 命令名、help 文案、执行逻辑；命令可读写 `CommandContext`（editor / registry / services） | `src/cli/CommandDispatcher.ts`：`execute` 调用 `registry.command(name)`；`HelpCommand` 遍历 `registry.commands` | 19 条 builtin（`src/plugins/builtin/commands/`）；`stats`、`dir` | `stats`/`dir` 不在 help 中，执行 → `error: unknown command: stats` / `dir` | 未知命令报错；manifest 未声明而注册 → mismatch；重名 → `error: duplicate registration: commands/<name>`；`execute` 抛错 → 一行 `error:`，文档由事务回滚 |
| `TreeDecorator` | `src/kernel/TreeDecorator.ts` | 为结构树行尾提供零个或多个标签；实例自行维护状态 | `src/kernel/TreeFormatter.ts`：`format` / `append` / `decorate`，由 `src/plugins/builtin/commands/TreeCommand.ts` 的 `execute` 传入 `registry.decorators` | `(box)`（`BoxTypeDecorator`）；`modified-star`（`ModifiedStarDecorator`） | `tree` 与 Phase 1 逐字节相同，无行尾标签 | 重名/清单不一致由 host 拒绝；decorator 抛错会使该次 `tree` 以一行 `error:` 结束（不修改文档） |
| `AttributeHandler` | `src/kernel/AttributeHandler.ts` | 判断某图形+属性是否由自己负责，并执行领域语义修改；返回用户可见消息 | `src/kernel/PluginRegistry.ts`：`attributeHandlerFor`；由 `src/plugins/builtin/commands/SetCommand.ts` 的 `apply` 调用 | `box-attributes`（`fill` 传播到内部 rect、`label` 改写内部 text） | 无处理器时回到 Phase 1 白名单：普通 `fill/stroke/...` 仍可改，未定义属性 → `error: unknown attribute: <attr>`；box 的 `label` 在没有处理器时按未知属性处理 | 处理器 `handles` 必须无副作用；`apply` 抛错时当前 `set` 事务整体丢弃，不落入默认处理；重名/优先级规则见 ADR-1 |

四个接口都定义在 `src/kernel/`，内核只持有接口数组/映射，不导入任何具体插件类。builtin 六种图形与 19 条命令本身也由 `@svgframe/plugin-builtin` 通过同一注册路径装配，因此默认行为不依赖“内核内置表”。

### 3. 命令插件：`stats` 与 `dir`

**stats。** `src/plugins/command-stats/StatsCommand.ts` 从 `document.children` 按当前子节点顺序深度优先遍历。叶子按 `shape.type` 计数，类型按首次出现顺序；`g` 与 `box` 只计 `containers`，根 `svg` 不计；`box` 内部叶子照常计数。输出示例：

```text
rect: 3  circle: 1  text: 2  (total 6, containers 2)
```

空文档为 `(total 0, containers 0)`；命令只读，不进入 undo 栈。命令名、参数规则、help 行都由插件提供；`help` 只在已加载时列出它。

**dir。** `src/plugins/command-dir/DirCommand.ts` 通过内核的 `DirectoryReader` 端口访问文件系统，默认列出进程当前工作目录（`list('.')`），不依赖 SVG 文档，不改变文档、dirty 状态、工作目录或 undo/redo 历史。排序与显示：

- 目录在前、文件在后、特殊项最后；组内按名称的 UTF-16 升序，稳定排序；
- 包含 `.` 开头的隐藏项，不列出 `.`/`..`；
- 目录 `[DIR]`、文件 `[FILE]`、符号链接及其他特殊项 `[LINK]`，标记后两个空格；
- 空目录 `(empty directory)`；
- 读取失败输出 `error: cannot read directory: <resolved path>`，随后仍可继续命令。

两种装配都注入同一个 `NodeDirectoryReader`（`src/host/NodeDirectoryReader.ts`），见第 9 节。

### 4. 属性扩展点契约（ADR-1）

**背景。** `set <id> <attr> <value>` 需要一个统一位置处理“属性在特定图形上的领域语义”，而不是在 `SetCommand` 里增加 `box`、`fill`、`label` 分支。

**接口（最终版）。**

```ts
export interface AttributeUpdate {
  readonly document: SvgDocument;   // 当前事务的工作副本
  readonly shape: Shape;            // 目标图形（工作副本中的对象）
  readonly attr: string;
  readonly value: string;
}

export interface AttributeHandler {
  readonly name: string;            // 稳定注册名，用于清单与重复检查
  readonly priority?: number;       // 越大越优先；同优先级按注册顺序
  handles(shape: Shape, attr: string): boolean;   // 纯判定，不改状态
  apply(update: AttributeUpdate): string;         // 返回用户可见消息；可抛错
}
```

**目标图形的访问。** 处理器只拿到 `AttributeUpdate.shape` 和工作副本 `document`；通过 `Shape` 的公开方法读取/修改（`type`、`id`、`children`、`geometry()`、`set()`，或插件自己图形类的公开方法，如 `Box.setFill` / `setLabel`）。图形字段仍是 private，处理器不能依赖内核内部结构；`box` 处理器通过 `instanceof Box` 和公开方法定位 `n1-rect` / `n1-label`。

**多处理器冲突。** 注册名必须唯一（`PluginHost` 检查）。多个处理器同时命中时，不组合、不重复执行：按 `priority` 降序，`priority` 相同按注册顺序，取第一个；ADR 选择“优先级选择”而不是“拒绝”，因为属性语义通常只有一个所有者，优先级给插件作者显式覆盖权，同时避免同一 `set` 被多次修改。`attributeHandlerFor` 返回唯一处理器。

**一次 `set` = 一个 undo 单元。** `SetCommand` 继承 `EditCommand`；`Editor.edit` 先 `document.clone()` 得到工作副本，再调用 `apply`，成功后由 `HistoryEntry` 保存修改前后两份快照并压入 `past`。即使处理器改了多个子部件（`fill` 改 rect，或未来同时改 rect+text），历史仍只有一条；`undo` 整体恢复，`redo` 整体重做。

**部分修改后抛错。** 工作副本在 `CommandHistory.execute` 中丢弃，当前文档未被替换，`past`/`future` 不变；错误向上抛给 dispatcher，输出一行 `error:`。`SetCommand` 明确**不回退到默认白名单**，避免处理器改了一半后又被默认规则覆盖而掩盖错误。测试见 `test/box.test.ts`（fill/label undo/redo）和 `test/plugin-host.test.ts`（处理器改值后抛错，文档与历史不变）。

### 5. 图形插件 `box`（ADR-2）

**结构。** `Box extends Group`，`type = 'box'`，`xmlTag = 'g'`，内部固定两个必需子部件：

```text
create box n1 120 100 160 60 "开始"
box#n1 created (g#n1 + rect#n1-rect + text#n1-label)
```

- 子部件 id 为 `<id>-rect` / `<id>-label`；创建时先由 `document.add` 检查整个新增子树的 id，任一冲突整条命令失败，不留下容器或子部件（`test/box.test.ts`）。
- `move`/`scale` 走 `Group` 的多态递归，文字随矩形移动；可以 `in`、被 `group`、嵌套 `box`；`ungroup` 被拒绝：`error: cannot ungroup composite shape: n1`。
- `set fill` / `set label` 由 `box-attributes` 处理器改为内部 rect / text；消息分别为 `box#n2 fill propagated to n2-rect`、`box#n2 label updated: "..."`，每条命令一个 undo 单元。
- 树行显示 `g#n1`，由 `(box)` 装饰器追加类型标注；消息和 `show` 使用 `box#n1`。

**序列化与读回。** 编码为普通 SVG：

```xml
<g id="n1" data-kind="box">
  <rect id="n1-rect" .../>
  <text id="n1-label" ...>开始</text>
</g>
```

`BoxShapeProvider.matchesSvg` 只匹配 `<g data-kind="box">`，`svgPriority = 10` 高于通用 `g` 的 0。未安装 box 插件时，普通 `g` provider 接收该元素，`data-kind` 作为 imported attribute 保留，功能不损、语义降级（树不再显示 `(box)`，但可编辑、可保存并原样写回）。已安装插件但读回缺必需子部件、子部件类型/派生 id 错误时，`validateRead` 抛错，`SvgXmlCodec.decode` 抛错 → `Editor.read` 不替换当前文档；不生成不完整 box 对象。重复 id 由 codec 在补齐 id 前统一拒绝，不能靠降级消除。

**不变量保护。** 必需子部件不能通过 `delete` / `addto` / `group` 移走：`Group.remove` 调用 `canRemoveChild`，`Box` 对 `-rect`/`-label` 返回 false，报 `error: cannot remove required child of box#n1: n1-rect`。允许在 box 内追加额外子节点（例如嵌套 box），因此 `canInsertChild` 不设限；`canUngroup` 为 false。删除整个 box 正常，作为一个 undo 单元。

### 6. 树标签插件（ADR-3）

**`(box)`。** `BoxTypeDecorator` 只检查 `line.shape?.type === 'box'`，返回 `['(box)']`；与 box 的图形/属性实现同包，但与 `modified-star` 互不感知。

**`modified-star`。** `ModifiedStarDecorator` 在构造时订阅 `EditorEvents`，只在 `kind === 'baseline'`（`init` / `read` / 成功 `save`）时更新实例字段 `baseline`。`baseline` 保存根文档签名和每个 id 的子树签名；`decorate` 比较当前签名，不同则返回 `['*']`。状态只在实例字段，没有模块级变量；两个 `TestEnvironment` 实例互不影响（`test/tree-decorators.test.ts`）。

**三处取舍。**

1. **dirty 判定：内容与上次保存不一致。** 选择内容比较而非“发生过编辑命令”。`init`/`read`/`save` 后无 `*`；编辑后出现；`undo` 回到保存点时签名相同，`*` 消失；`redo` 再次出现。理由是 `*` 在用户心智中表示“与磁盘/上次保存不同”，而不是“曾经动过”。新建节点不在 baseline 映射中，因此立即标记；`canvas` 修改宽高会改变根签名，只标记根行（画布大小不是叶子内容）。
2. **祖先传播：标记祖先容器。** 容器签名递归包含子节点签名，所以子图形变化会同时标记其所有祖先（包括根 `svg`）；这与内容比较一致，也让“某分支有未保存变化”在折叠树中可见。ADR 选择的代价是改动一个深层叶子会标亮整条路径，而非只标叶子。
3. **同一行多个标签的拼接顺序：按装饰器注册顺序，空格分隔。** 最终装配中 box 先于 `modified-star`，因此行尾为 `(box) *`；`modified-star` 不感知 `(box)`，`(box)` 也不感知 `*`。新增标签只需注册，内核 `TreeFormatter` 与渲染器代码不变；无标签时输出与 Phase 1 逐字节相同（`test/tree-decorators.test.ts`）。

### 7. 两种装配方式与配置格式

**方式 A：改代码。** 顶层装配文件是 `src/assembly/DefaultAssembly.ts`：

```ts
export function activateDefaultPlugins(host: PluginHost, includeOptional = true): void {
  host.install(new BuiltinPlugin());
  if (!includeOptional) return;
  host.install(new StatsCommandPlugin());
  host.install(new DirCommandPlugin());
  host.install(new BoxShapePlugin());
  host.install(new ModifiedStarPlugin());
}
```

新增插件时只改这一个装配文件（加 import 与一行 `host.install`），类型检查完整、调试直接；代价是必须重新构建。

**方式 B：改配置。** 仓库根的 `plugins.config.json`：

```json
{
  "plugins": [
    { "module": "./src/plugins/builtin" },
    { "module": "./src/plugins/command-stats" },
    { "module": "./src/plugins/command-dir" },
    { "module": "./src/plugins/shape-box" },
    { "module": "./src/plugins/tree-modified-star" }
  ]
}
```

- `module` 为字符串模块名；以 `.` 开头或绝对路径按**配置文件所在目录**解析，包名按 Node 的模块解析规则解析。
- 数组顺序即加载/注册顺序；`enabled: false` 完全跳过（不 import、不打印错误）。
- `options` 为可选对象，作为默认导出类构造函数的第一个参数：`export default class X { constructor(options) { ... } }`。
- 插件 `package.json` 的 `contributes` 声明 `shapes` / `commands` / `decorators` / `attributes` 四类名称列表，缺省为空。加载器读取它，与激活时实际注册的类别/名称集合比较。
- 方式 A 与 B 都经过 `PluginHost.install()`：先 `RegistrationSession` 暂存，再检查重名、比较清单，全部通过才 `commit`；失败时该插件暂存注册整体丢弃，已成功插件保留，继续加载后续模块。

**加载失败输出（均以 `error:` 开头，主程序继续启动）：**

| 失败 | 输出 |
|---|---|
| 模块找不到 | `error: plugin not found: <module>` |
| 没有默认导出 | `error: plugin has no default export: <module>` |
| `contributes` 与实际注册不一致 | `error: plugin manifest mismatch: <name> (declared: shapes=[…] commands=[…] decorators=[…] attributes=[…]; registered: …)` |
| `activate` 抛错 | `error: plugin failed to activate: <name> (<reason>)` |
| 同类重名 | `error: duplicate registration: <category>/<name>` |
| 配置语法/结构不合法 | `error: invalid plugin config`，回退到 builtin-only 默认装配 |
| 模块存在但求值/依赖失败 | `error: plugin failed to activate: <name> (<reason>)`（不误报 not found） |

加载器 `src/host/PluginConfigLoader.ts` 不含任何具体插件 import、名称映射或条件分支；测试 `test/plugin-manifest.test.ts` 直接检查源码中不出现插件目录名/包名。配置装配的启动命令：

```sh
npm run cli -- --config plugins.config.json
npm run cli -- --config plugins.baseline.json   # 仅 builtin，用于基线
```

### 8. 配置清单校验时机（ADR-4）

**决定：先校验整个配置文件结构，再逐个插件“激活—校验—提交”；单插件失败只回滚该插件。**

- 读取 JSON 后先验证 `plugins` 数组、每项 `module` 为非空字符串、`enabled` 为布尔、`options` 为普通对象；任一不合法 → 打印 `error: invalid plugin config`，回退 builtin-only，不尝试部分加载（避免半配置状态）。
- 单个插件在 `activate` 期间只写暂存区；激活后先查重名，再比较 manifest，最后 `commit`。任一失败丢弃暂存区。这样“清单不一致/激活失败必须撤销该插件全部暂存注册”有唯一实现位置。
- 选择“先校验再提交”而非“先提交再回滚”，因为回滚已提交的注册需要额外撤销日志，容易漏掉注册顺序/索引；暂存区没有可见性，失败天然无副作用。
- 为什么在加载器之外还有 `PluginHost`：方式 A 没有 loader，但也必须经过同一注册/校验/回滚路径；`PluginHost` 是内核提供的唯一安装入口，loader 只是“解析模块并实例化”的装配侧适配器。

### 9. `dir` 的目录访问接口与适配器模式

```ts
// src/kernel/DirectoryReader.ts
export interface DirectoryEntry {
  readonly name: string;
  readonly kind: 'directory' | 'file' | 'other';
}
export interface DirectoryReader {
  list(path: string): readonly DirectoryEntry[];  // 失败抛 cannot read directory: <path>
}
```

| 适配器模式角色 | 本实现 |
|---|---|
| Target（客户端期望的接口） | `DirectoryReader`，由 `DirCommand` 依赖 |
| Adaptee（被适配的现有实现） | Node.js 的 `node:fs.readdirSync(..., { withFileTypes: true })` |
| Adapter（适配器） | `NodeDirectoryReader`（`src/host/NodeDirectoryReader.ts`）：把 `Dirent` 转成 `DirectoryEntry`，把异常统一成 `cannot read directory: <resolved path>`，不遍历符号链接目标 |
| Client（客户端） | `DirCommand.execute`：只调用 `list('.')`，再交给 `DirectoryListingFormatter` 排序/渲染 |

两种装配都由 `src/main.ts` 创建**同一个** `NodeDirectoryReader` 实例并放入 `HostServices`，因此代码装配与配置装配使用同一目录访问接口、同一个适配器实现；`dir` 插件不依赖 Node，也不依赖内核/宿主实现。测试替身 `FakeDirectoryReader` 覆盖混合文件/目录、隐藏项、空目录、读取失败、稳定排序；`NodeDirectoryReader` 用临时目录做集成测试（`test/dir.test.ts`）。符号链接在 Windows 无权限时测试会跳过，格式化逻辑仍由混合项测试覆盖。

### 10. 指标与规模

指标由 `scripts/metrics.mjs` 从 git 历史生成（`final` → 当前/p2），不复用测试或手填数字。完整表格见 [docs/metrics/metrics.md](../docs/metrics/metrics.md)，原始数据见 [metrics.json](../docs/metrics/metrics.json)。分类规则：内核 = `src/domain`、`src/kernel`、`src/application`、`src/infrastructure`、`src/cli`；装配处 = `src/assembly`、`src/host`、`src/main.ts`；插件 = `src/plugins/**`。测试、依赖、构建产物、文档不计入；VSCode 扩展单独列出。

当前生成结果（可执行 `npm run metrics` 复核）：

| 类别 | final 行数 | p2 行数 | Δ 行数 | final 圈复杂度 | p2 圈复杂度 | Δ 圈复杂度 |
|---|---:|---:|---:|---:|---:|---:|
| kernel | 1171 | 1377 | +206 | 237 | 257 | +20 |
| assembly | 8 | 216 | +208 | 1 | 56 | +55 |
| plugin | 0 | 668 | +668 | 0 | 88 | +88 |
| **总计** | **1179** | **2261** | **+1082** | **238** | **401** | **+163** |

行数按非空物理行计；圈复杂度由 TypeScript AST 统计 `if/for/while/do/catch/case/三元/&&/||/??` 节点再加 1。VSCode 扩展的规模单独见 metrics 报告，不混入上述 CLI 增量。Phase 1 的 19 条命令从 application/commands 移到 builtin 插件，因此内核行数下降的部分被插件行数吸收；增量主要来自四个扩展点接口、注册/校验/加载器、box 复合图形与测试所需的生产代码。

---

## 三、交付、过程与验收

### 1. 测试与验证

`npm run check` 依次执行严格类型检查、全部测试、正式构建。测试按文件组织：

| 测试文件 | 重点 |
|---|---|
| `test/domain.test.ts` | 多态几何、深复制、树顺序、循环、白名单 |
| `test/commands.test.ts` | 词法、事务、历史屏障、递归溢出回滚、结构编辑 |
| `test/svg.test.ts` | 六种内置 + box 读写、ID 补齐、失败读入、viewBox、变换、原子保存 |
| `test/presentation.test.ts` | tree/show 精确格式、REPL |
| `test/acceptance.test.ts` | 全部编辑 undo/redo、错误参数、真实 CLI 子进程 |
| `test/architecture.test.ts` | 分层依赖、插件只依赖公开 API、一类一文件 |
| `test/plugin-host.test.ts` | 清单不一致、激活抛错、重复注册、回滚、属性优先级/失败回滚 |
| `test/plugin-manifest.test.ts` | 每个插件 package.json 与类元数据一致；加载器无插件硬编码 |
| `test/config-loader.test.ts` | 四类加载失败、重复、回滚、enabled/options、非法配置 |
| `test/assembly.test.ts` | 方式 A/B 在固定目录下逐字节一致；非法配置回退 |
| `test/stats.test.ts` | 类型顺序、容器、空文档、只读、help/禁用 |
| `test/dir.test.ts` | 排序、隐藏、空、失败、历史不受影响、真实适配器、符号链接 |
| `test/box.test.ts` | 结构/嵌套/移动、fill/label undo、冲突原子性、读写降级、非法读入、§6.1 会话 |
| `test/tree-decorators.test.ts` | modified-star 状态机、祖先传播、read/init 基线、两个标签并存、基线逐字节 |
| `test/transcript.test.ts` | 三个会话的 A/B 与提交的期望输出逐字节比较 |
| `test/vscode-outline.test.ts` | 大纲解析器（与扩展 `test/` 互补） |

VSCode 的两项效果由 `vscode-svg-explorer/test/` 的纯函数测试与 Extension Development Host 截图共同佐证；异常输入用 `samples/broken.svg` 手工验证，解析器对不完整 XML 抛错并由 provider 清空大纲。截图环境为 VS Code 1.147.0（Extension Development Host）；该版本工作台未显示 Outline 面板，因此图 2/3 使用同一 `DocumentSymbolProvider` 驱动的原生符号树验证层级和定位，扩展代码仍同时注册了 `DocumentSymbolProvider` 供原生 Outline 使用。

### 2. 双装配与基线证据

- `test/transcript.test.ts` 对 `doc/transcript/{cli-1,box,commands}.txt` 分别在方式 A 与方式 B 下启动真实 CLI，输出必须同时等于提交的 `*.expected.txt`，且两次 stdout 逐字节相同。
- `cli-1` 在 `--no-optional-plugins` 与 `plugins.baseline.json` 下运行，期望输出由 **`final` 标签** 的 Phase 1 代码生成；本次实现已用它做过对照，结果完全一致（含两条预期错误、`read other.svg` 警告、tree 文本）。
- `box`、`commands` 会话在完整插件集下运行；`commands` 的 `dir` 使用内容固定的临时目录，日志/输出不在该目录内，避免目录列表自变。
- `test/assembly.test.ts` 额外覆盖同一目录下 `stats`/`dir` 与 help 的 A/B 一致，以及非法配置回退。

### 3. 过程提交与“零差异”核对

| 节点 | 提交 | 内容 |
|---|---|---|
| 框架可扩展 | `fbf81da` | 四个扩展点、注册表、PluginHost、SVG 编解码改为 catalog、builtin 插件化、Phase 1 回归测试 |
| 命令插件 A（方式 A 演示） | `ba1644c` | 新增 `command-stats` 包；运行代码只改 `src/assembly/DefaultAssembly.ts` 一个顶层装配文件；测试/文档另列 |
| 命令插件 B（方式 B 演示） | `9dc6ebd` | 新增 `command-dir` 包；已有运行代码不改，只改 `plugins.config.json`；测试另列 |
| 双装配对齐 | `552cd0b` | 把 `dir` 加入 A、`stats` 加入 B；加载器/宿主/双装配测试 |
| box 接入 | `52b15b5` | 新增 `shape-box` 包；同时改 A/B 两处装配；内核与既有插件零改动 |
| 标签完成 | `a85b67a` | 新增 `tree-modified-star` 包；box 的 `(box)` 与 `*` 并存；内核/渲染器零改动 |
| VSCode 实践 | `faddaf5` | Explorer `[]` 标记、原生 `DocumentSymbolProvider`、容错解析器、示例与 13 项扩展测试、截图 |
| 收尾 | `p2` 标签所在提交 | 文档、指标、transcript、README/提交说明 |

核对命令与结果：

```sh
git diff --name-status ba1644c^ ba1644c   # 仅新增 stats 包 + DefaultAssembly + 测试
git diff --name-status 9dc6ebd^ 9dc6ebd   # 仅新增 dir 包 + plugins.config.json + 测试
git diff --stat 52b15b5^ 52b15b5 -- src/kernel src/domain src/application src/infrastructure src/cli src/plugins/builtin
# （空输出：box 接入没有改内核或既有插件）
git diff --stat a85b67a^ a85b67a -- src/kernel src/domain src/application src/infrastructure src/cli src/plugins/builtin src/plugins/shape-box
# （空输出：新增标签没有改内核、builtin 或 box 插件）
```

`dir` 加载器独立性用 `test/plugin-manifest.test.ts` 的源码检查辅助人工复核：加载器目录不出现任何插件包名/目录名，也没有静态插件 import。该搜索不是唯一判据，真正的证明是 `PluginConfigLoader` 只做通用 `import()` 与 `host.install()`。

### 4. 与 AI 协作的过程记录

| 阶段 | 讨论/发现 | 验证证据 |
|---|---|---|
| 框架拆分 | 先确定四个扩展点的最小接口：ShapeProvider 需要 `matchesSvg`/优先级处理复合 `g`；Command 需要 help 动态化；Decorator 需要 baseline 事件；AttributeHandler 需要事务/错误回滚 | 28 项 Phase 1 回归测试通过；`--no-optional-plugins` 输出与 `final` 逐字节一致 |
| 命令插件 | 先把 stats 作为方式 A 演示、dir 作为方式 B 演示，再把两行装配补回对齐；避免在插件提交里改内核 | 两个提交的 `git diff --name-status` 只有预期文件；加载器四条失败路径测试 |
| box | 发现 `g` 与 `<g data-kind>` 的解析冲突，用 `svgPriority` 解决；发现 box 可嵌套与“必需子部件不可删除”的矛盾，用 `canRemoveChild` 只保护 `-rect`/`-label`，额外子节点允许 | 冲突原子性、降级读回、非法读入、§6.1 会话测试 |
| 标签 | 用“内容签名 vs baseline”而不是“编辑次数”实现 dirty；容器签名包含子节点自然实现祖先传播；用注册顺序定义拼接 | 独立状态机测试、undo 回保存点、基线逐字节 |
| 收尾 | 发现 `npm run cli` 的 tsx 在临时 cwd 下解析不到，transcript/A-B 测试改用绝对 loader；配置模式仍以 tsx 源码运行，构建模式只保证默认装配 | `test/transcript.test.ts`、`test/assembly.test.ts` 在临时目录通过 |

AI 生成的每项设计都通过测试或源码检查复核；没有把未执行的检查写成通过。

### 5. 已知限制

- 配置装配加载的是仓库内 TypeScript 源码，需通过 `npm run cli -- --config ...`（`tsx`）运行；`npm run build`/`npm start` 只保证默认代码装配。若要把配置模式用于生产，应把插件编译成 JS 并调整配置模块路径。
- 插件激活与命令执行都是同步接口；异步插件、并行加载、热插拔不在本阶段范围。
- `ShapeProvider` 的 SVG 读回仍复用 Phase 1 的 xmldom + transform 归一化；只支持 translate/正向等比 scale，其他 transform 明确报错。
- `box` 的模板固定为 `<id>-rect` + `<id>-label`，矩形/文字样式模板为默认 `#4a90d9` 与 `x+20/y+35`，未提供每个实例的模板参数。
- 树标签的祖先传播会让深层修改标亮整条祖先路径；如果课程更希望“只标叶子”，可在 `ModifiedStarDecorator` 中改为只比较自身签名（ADR 中已记录取舍）。
- VSCode 扩展以源码方式运行与截图，未提供 `.vsix` 打包；安装需 `npm install` + `F5`。本机 VS Code 1.147.0 的 Explorer 未渲染 Outline 面板，截图用同一 provider 的原生符号树代替；在保留该面板的 VS Code 版本中无需改代码即可显示。
- 指标比较的 `p2` 列在打标签前由工作树生成；打 `p2` 后再运行 `node scripts/metrics.mjs --to p2` 可得到严格按标签的复核结果。VSCode 扩展不并入 CLI 增量。
