# PJ1 Phase 2 · 插件实践与插件式 SVG 编辑器

Phase 1 的 TypeScript/面向对象 CLI SVG 编辑器在 Phase 2 中完成两部分：

1. **VSCode 扩展**：Explorer 中 `.svg` 文件显示 `[]` 标记；SVG 源码使用原生 Outline（同一 `DocumentSymbolProvider` 驱动）展示嵌套层级并定位源码。
2. **CLI 插件式重构**：四个内核侧扩展点（`ShapeProvider`、`Command`、`TreeDecorator`、`AttributeHandler`），`stats`/`dir` 命令插件、`box` 复合图形插件、`modified-star` 与 `(box)` 树标签，以及代码装配 / 配置装配两条路径。

- [项目文档：架构、扩展点清单、两种装配、ADR、VSCode 分析、验收证据](doc/README.md)
- [VSCode 扩展源码与安装步骤](vscode-svg-explorer/README.md)
- [指标报告（脚本从 git 历史生成）](docs/metrics/metrics.md)
- [Phase 2 原始任务说明](phase_cli_2.md)
- 远程仓库：<https://github.com/Flowers-zyt/software-design-pj>
- 提交版本：Git 标签 `p2`（Phase 1 为 `final`）

## 运行

需要 Node.js 22 或更高版本。在项目根目录：

```sh
npm ci
npm run check                 # 严格类型检查 + 测试 + 正式构建
npm run cli                   # 方式 A：默认代码装配（全部插件）
npm run cli -- --config plugins.config.json   # 方式 B：配置装配
npm run cli -- --no-optional-plugins         # Phase 1 最小装配，用于基线比较
```

启动后提示符为 `svg>`；`help` 列出当前实际加载的命令，Ctrl+C 或 EOF 退出。Phase 1 的六种图形与十九个命令在最小装配下行为与 `final` 逐字节一致。

最小用例（完整插件集）：

```text
init 800 600
create box n1 120 100 160 60 "开始"
create box n2 520 100 160 60 "处理数据"
create line arrow1 280 130 520 130 black
group flowchart n1 n2 arrow1
set n2 fill #f5a623
set n2 label "处理数据 v2"
stats
tree
save demo.svg
```

## 双装配与回放

```sh
npm run cli < doc/transcript/cli-1.txt
npm run cli -- --config plugins.baseline.json < doc/transcript/cli-1.txt
npm run cli < doc/transcript/box.txt
npm run cli -- --config plugins.config.json < doc/transcript/box.txt
```

`doc/transcript/` 下保存输入、期望输出与所需 SVG；`test/transcript.test.ts` 会在固定临时目录中同时运行两种装配并逐字节比较。`dir` 会话需要固定的临时目录内容，具体步骤见项目文档。

## VSCode 扩展

```powershell
cd vscode-svg-explorer
npm install
npm run compile
npm test
code --extensionDevelopmentPath="$PWD" samples
```

打开 `samples/example.svg` 查看 `[]` 标记、原生符号树 / 大纲与源码定位；`samples/broken.svg` 用于验证不完整 XML 清空大纲而不崩溃。

## 验证

```sh
npm run check
npm run metrics
```

`npm run check` 执行严格类型检查、77 项自动化测试（含真实 CLI 子进程、双装配 transcript、插件 host/loader、box、树标签、目录适配器）和正式构建。VSCode 扩展有独立的 13 项纯函数测试。GitHub Actions 对 Windows / Ubuntu 执行相同 CLI 检查。指标脚本从 `final` 到当前版本（或 `p2`）生成文件清单、内核 / 装配处 / 插件行数与圈复杂度增量。

## 阶段范围

四个扩展点均有内核侧接口和至少一个插件实现；`box` 以复合图形验证零内核改动；`dir` 通过适配器访问文件系统；两种装配共用同一注册/校验路径。完整语义、ADR、扩展点清单、截图和已知限制见 [doc/README.md](doc/README.md)。
