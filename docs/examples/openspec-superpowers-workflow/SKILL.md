{{SENSITIVE:text.2}}{{SENSITIVE:text.3}}{{SENSITIVE:text.4}}
name: {{SENSITIVE:text.0}}
description: Use when 用户明确说 project_analysis/run project_analysis/使用 project_analysis，或表达初始化项目/分析当前项目；也用于 OpenSpec/Superpowers 强约束开发、/opsx-*、新增需求、BUG 修复、TDD 微任务、验收归档；不用于轻量脚本。
---

# OpenSpec + Superpowers 强约束开发工作流

## 核心定位

这是一个把 **OpenSpec 的规范约束** 与 **Superpowers 的行为约束** 叠加使用的半自动开发工作流。人类负责需求边界、关键决策、人工评审和合并确认；Agent 负责规范落地、TDD 实施、质量检查、测试补全和归档辅助。

适合质量优先、过程可追溯、变更需归档、团队协作要求强的项目。缺点是流程复杂、上下文和 token 消耗较高，不适合一次性脚本或无需追溯的小改动。

## 不可跳过的原则

1. **规范先行**：任何新增需求或 BUG 修复都先建立 OpenSpec 变更，不能直接改代码。
2. **人工把关**：需求完善、关键方案、执行方式、人工评审、分支合并必须由用户确认。
3. **隔离开发**：规格文件准备完成后，必须建立干净的 git worktree 再实施。
4. **上下文重置**：进入实施阶段前，建议开启新会话，让 Agent 只读取规范文件，避免旧上下文污染。
5. **严格 TDD**：每个微任务都使用 test-driven-development，先写失败测试，再做最小实现，再重构。
6. **最小影响**：严禁扩展需求、过度设计、扩大修改范围；只改完成任务所必需的代码。
7. **多重验收**：必须经过 OpenSpec 验收、Agent 代码评审、人工评审、测试验证。
8. **归档闭环**：变更完成后归档 OpenSpec，并按需更新 graphify 项目图谱。
9. **自动流转**：仅在「需求讨论或问题确认」「文档审核」「人工验收」三个阶段需要用户介入；其它不涉及用户提供信息或审核的节点自动流转到下一阶段，不中断等待用户确认。

## 用户介入与自动流转

工作流全程仅需用户在以下 **三个节点** 介入，其余阶段自动流转：

| 介入节点 | 对应阶段 | 介入内容 | 标记 |
|---|---|---|---|
| **需求讨论或问题确认** | 阶段 A（需求完善）、BUG 阶段 A（问题确认） | 与用户多轮澄清需求、确认不明确之处，用户最终确认需求完整 | 🔒 介入 |
| **文档审核** | OpenSpec 规范文件生成后、设计文档定稿后 | 用户审核生成的需求文档、设计文档、规格文件等，确认无误后授权进入实施 | 🔒 介入 |
| **人工验收** | 验收与测试阶段末期 | 用户审查 Agent 修改的文件、测试结果和验收报告，确认质量达标 | 🔒 介入 |

自动流转规则：
- 标记为 **🔄 自动** 的阶段，Agent 完成当前阶段后直接进入下一阶段，不暂停等待用户确认。
- 标记为 **🔒 介入** 的阶段，Agent 必须暂停并等待用户明确确认/反馈后才可继续。
- 自动流转不等于跳过质量检查；每个阶段的内部质量门禁仍然严格执行。

## 快速路由

| 用户意图 | 工作流 |
|---|---|
| 明确说 `project_analysis`、初始化项目、分析当前项目 | project_analysis 项目分析初始化 |
| 新增功能、集成模块、做特性开发 | 新增需求开发 |
| 修复已知缺陷、异常行为、回归问题 | BUG 修复 |
| 拆解 tasks.md 或制定执行计划 | 微任务编排 |
| 进入编码实施 | TDD 执行循环 |
| 完成后准备验收 | 验收与测试 |
| 完成后沉淀规范 | 归档与复盘 |

## omo-slim Orchestrator 集成

如需让 oh-my-opencode-slim 的 Orchestrator 在编排前先按本 skill 做 guided 路由，可按 `references/omo-slim-guided-install.md` 安装用户级配置。该安装会添加：

- `~/.config/opencode/prompts/orchestrator_append.md`：Orchestrator 追加提示词。
- `~/.config/opencode/commands/opsx-workflow.md`：显式分析命令 `/opsx-workflow <需求>`。

注意：`orchestrator_append.md` 应放在 `~/.config/opencode/prompts/` 根目录；只有明确需要 preset 专属覆盖时，才放入 preset 子目录。

## 工作流启动前置检查

启动任何工作流路径（`project_analysis`、新增需求开发、BUG 修复等）前，**必须先检查 OpenSpec 是否已初始化**。

### 检查方法

1. 检查项目根目录是否存在 `openspec/` 目录。
2. 检查 `openspec/` 目录下是否存在有效配置或工作流文件。
3. 检查 OpenSpec 的 `/opsx-*` 命令是否在当前会话中可用。

### 未初始化时的处理

如果检查发现 OpenSpec 尚未初始化，或当前会话无法识别 `/opsx-*` 命令：

1. **立即停止工作流**，不继续执行后续任何阶段。
2. **Agent 不得执行 `openspec init`、`openspec init --tools opencode` 或 `openspec update`**。这些命令统一由用户退出当前 Agent 工具后在普通终端执行。
3. 向用户输出以下引导信息（必须完整输出，不可省略）：

```text
⚠️ 检测到 OpenSpec 尚未初始化（或当前会话未加载 OpenSpec 指令），本工作流依赖 OpenSpec 支持。

请先退出当前 Agent 工具，在普通终端中完成初始化：

1. 在项目根目录执行：
   openspec init --tools opencode

   如需使用 OpenSpec workflow 配置，可继续执行：
   openspec config profile
   # 选择 Workflows only
   # 使用空格勾选所需工作流节点，然后回车
   openspec update

2. 确认 openspec/ 目录已加入 git 仓库：
   git status --short
   git add openspec/
   git commit -m "chore: {{SENSITIVE:text.1}} openspec"

3. 重启 opencode / Agent 工具。

4. 用相同 Session ID 继续本次会话，工作流将从 OpenSpec 检查后恢复执行。

⚠️ 重要：不要要求 Agent 在当前 Session 中执行 openspec init。初始化后当前 Session 无法加载新生成的 OpenSpec 指令和 skill，必须重启 Agent 工具后才能生效。
```

### 已初始化的处理

如果 OpenSpec 已正确初始化且 `/opsx-*` 命令可用，直接进入对应工作流路径的下一阶段。

## project_analysis 项目分析初始化

### 触发与边界

Use when:
- 用户明确说 `project_analysis`、`run project_analysis`、`使用 project_analysis`。
- 用户表达需要初始化项目、分析当前项目、为现有项目建立 Agent 可检索的架构/API/规范文档。

NOT for:
- 新增特性开发。
- BUG 修复。
- 轻量级脚本编写。

Does:
- 在 OpenSpec 已由用户完成初始化的前提下，使用 graphify 分析当前项目存量源码并构建/复用图数据库。
- 分析 SDK、API 接口和项目架构，形成对应文档。
- 更新项目文档索引和 Agent 记忆入口。

### 节点依赖总览

| 节点 ID | 类型 | depends_on | Agent 辅助 | 产物 / 门禁 |
|---|---|---|---|---|
| `node-init-openspec` | 人工门禁/检查 | 无 | orchestrator | OpenSpec 已初始化；否则停止并让用户退出 Agent 后手动初始化 |
| `node-graphify` | prompt | `node-init-openspec` | scout | `graphify-out/` 可用；已有则跳过重建 |
| `node-architect` | prompt | `node-graphify` | plan/oracle | `docs/architect/` 架构说明文档 |
| `node-api-docs` | prompt | `node-graphify` | scout | `docs/apis/` API/SDK 接口文档 |
| `node-graphify-update` | prompt | `node-architect`, `node-api-docs` | librarian | 执行 `/graphify . --update`，保持图谱与新文档同步 |
| `node-report` | prompt | `node-graphify-update` | orchestrator | 工作流执行报告、异常重试记录、下一步建议；按需更新 `docs/INDEX.md` 和 Agent 记忆入口 |

依赖规则：`node-architect` 与 `node-api-docs` 都只依赖 `node-graphify`，因此可并行执行；`node-graphify-update` 必须等待两者都完成后再执行。

### node-init-openspec：OpenSpec 初始化检查（人工门禁）

执行“工作流启动前置检查”。若未初始化，按前置检查的固定文案要求用户退出当前 Agent 工具后手动执行初始化命令并重启继续会话；Agent 不执行任何 OpenSpec 初始化命令。

### node-graphify：构建或复用项目知识图谱

提示词：

```text
/graphify .

由你执行决定最适合的构建方式，并遵从以下大方向：
1. 如果是多模块项目，则按模块进行构建
2. 如果文件较多，则先对前后端源码进行构建，然后再对文档进行构建，可以先忽略视频、音频等多媒体文档
3. 如果当前项目中已有 graphify-out 目录则不需要重新构建，进入下一流程节点
```

执行规则：
- 若 `graphify-out/` 已存在，优先读取 `graphify-out/GRAPH_REPORT.md`、`graphify-out/wiki/index.md`，不要重复高成本构建。
- 若不存在，按项目模块、源码/文档体量选择构建方式。
- 构建失败时最多重试 1 次；长任务允许较长 idle timeout。
- 不把视频、音频等多媒体作为首轮图谱输入。

### node-architect：生成架构说明文档

提示词：

```text
深入分析当前源码，使用 architect 架构师工作台技能编写架构说明文档，放在 docs/architect 目录下。
```

文档要求：
- 必须充分阅读源码，不得只复述 README。
- 优先利用 `graphify-out/GRAPH_REPORT.md` 中的 god nodes、community structure 和 `graphify-out/wiki/index.md` 的模块导航。
- `docs/architect/` 至少包含项目架构说明、模块关系、关键数据流、关键依赖、部署/运行视图；可按项目复杂度拆分多个 Markdown 文件。
- 如生成架构图，可使用 SVG/drawio/mermaid，但必须保留可编辑源文件或 Markdown 源码。

### node-api-docs：生成 API / SDK 接口说明文档

提示词：

```text
深入分析当前源码，编写或更新系统的 API 接口说明文档，保存在 docs/apis 路径下。
```

要求：
1. 必须充分理解并阅读当前源码，而不仅仅只是阅读项目的 README 等文档文件。
2. 如果当前项目已包含 `graphify-out/`，优先使用规则如下：
   - Before answering architecture or codebase questions, read `graphify-out/GRAPH_REPORT.md` for god nodes and community structure.
   - If `graphify-out/wiki/index.md` exists, navigate it instead of reading raw files.
   - After modifying code files in this session, run `graphify update .` to keep the graph current (AST-only, no API cost).
3. API 文档按以下规则结构化归纳：
   - 每个子模块一个文件夹，并必须包含一个子模块 API 文档索引，指导 Agent 查阅子模块 API 时以此为入口进行渐进式检索。
   - 模块内每个领域的所有操作相关 API 文档在同一个 Markdown 文档中维护。
   - 必须生成 `docs/apis/index.md` 作为各子模块 API 文档总索引，指导 Agent 查阅 API 时以此为入口进行渐进式检索。

目录结构示例：

```text
docs/apis
  ├── submodule1
  │     ├── domain1.md
  │     ├── domain2.md
  │     ├── domain<n>.md
  │     └── submodule1.md
  ├── submodule2
  ├── submodule<n>
  └── index.md
```

### node-graphify-update：更新图谱

当 `node-architect` 和 `node-api-docs` 都完成后执行：

```text
/graphify . --update
```

规则：
- 如果本轮只新增/更新文档且 graphify 支持 AST-only 增量更新，优先使用增量更新。
- 更新失败时记录原因，不阻塞执行报告，但必须在报告中列出补救命令。

### node-report：执行报告与下一步建议

总结流程执行报告：
1. 列出每个节点的执行状态、产物路径、跳过原因和失败重试情况。
2. 对异常错误流程自动重试；超过重试次数时给出可复现命令和人工修复建议。
3. 总结工作流执行成果并提供下一步行动建议给用户。
4. 检查是否需要生成或更新 `docs/INDEX.md`、`CLAUDE.md`、`AGENTS.md` 等 Agent 入口文档。

### 生成主索引与 Agent 记忆文档

本节是 `node-report` 的收尾子步骤，用于把本轮项目分析产物注册为 Agent 可渐进式检索的入口文档；不新增独立上游节点。

所有项目分析文档和设计说明文档生成完成后，必须执行本步骤。

#### 4.1 生成主索引文档

在 `docs/` 目录下生成 `INDEX.md` 主索引文件。该文件是 Agent 渐进式获取项目文档的唯一入口。

`INDEX.md` 模板结构：

```markdown
# 项目文档索引

> 本索引为 Coding Agent 提供项目文档的渐进式获取入口。
> Agent 在执行任何任务前应先读取本文件，根据任务类型按需读取相关文档。

## 文档速查表

| 文档 | 路径 | 说明 | 适用场景 |
|---|---|---|---|
| 项目架构说明 | docs/architect/architecture.md | 整体架构与模块划分 | 所有任务 |
| 关键函数说明 | docs/architect/key-functions.md | 核心业务逻辑函数 | 编码、重构 |
| Interface 接口说明 | docs/architect/interfaces.md | 模块间接口契约 | 跨模块开发 |
| SDK 接口说明 | docs/apis/index.md | 对外 SDK 用法与入口索引 | SDK 对接 |
| API 接口说明 | docs/apis/index.md | HTTP/RPC API 总索引 | 接口开发 |
| 数据流说明 | docs/architect/data-flow.md | 数据流转路径 | 数据层修改 |
| 状态机说明 | docs/architect/state-machines.md | 状态转换逻辑 | 状态相关修复 |
| 编码规范 | docs/coding-standards/coding-conventions.md | 代码风格与组织 | 编码任务 |
| 模块设计规范 | docs/coding-standards/module-design.md | 模块职责与依赖 | 新模块开发 |
| 模块/微服务调用规范 | docs/coding-standards/service-interaction.md | 服务间通信约定 | 跨服务开发 |
| 数据结构规范 | docs/coding-standards/data-structures.md | 数据模型定义 | 数据层修改 |
| 变量命名规则 | docs/coding-standards/naming-conventions.md | 命名风格约定 | 编码任务 |
| 专有名词词表 | docs/coding-standards/glossary.md | 术语与缩写 | 所有任务 |

## 使用方式

1. **任务开始前**：读取本文件，根据任务类型在速查表中定位相关文档。
2. **渐进式加载**：只读取当前任务直接相关的文档，避免上下文过载。
3. **跨模块任务**：优先读取架构说明和数据流文档，再按需深入模块细节。
4. **编码任务**：必读编码规范和命名规则；涉及新模块时补充阅读模块设计规范。
5. **接口对接任务**：必读 API/SDK 文档和模块调用规范。
6. **BUG 修复**：先读架构说明定位模块，再读数据流和状态机理解行为。

## 任务类型 → 必读文档映射

| 任务类型 | 必读文档 |
|---|---|
| 日常编码 | 编码规范、命名规则、专有名词词表 |
| 新模块开发 | 架构说明、模块设计规范、模块调用规范、编码规范 |
| 接口对接 | API/SDK 文档、模块调用规范、数据结构规范 |
| BUG 修复 | 架构说明、数据流说明、状态机说明（如涉及） |
| 重构 | 架构说明、编码规范、模块设计规范、命名规则 |
| 数据层修改 | 数据流说明、数据结构规范、状态机说明 |
```

生成时根据实际生成的文档填充速查表，未生成的文档不列出。

#### 4.2 更新 Agent 项目记忆文档

更新以下 Agent 记忆文件，在文件末尾追加文档索引引用指引。确保所有 Coding Agent 在执行任务前读取索引文件。

| 文件 | 适用 Agent | 优先级 |
|---|---|---|
| `CLAUDE.md` | Claude | 必须更新 |
| `AGENTS.md` | opencode、Codex | 必须更新 |
| `.cursor/rules` | Cursor | 如存在则更新 |
| `.trae/rules` | Trae | 如存在则更新 |
| `.windsurfrules` | Windsurf / CodeBuddy | 如存在则更新 |

追加内容模板（根据各 Agent 记忆文件的格式要求微调）：

```markdown
## 项目文档索引

执行任何开发任务前，必须先读取 docs/INDEX.md 获取项目文档索引。根据任务类型按索引指引渐进式加载相关文档，禁止在未阅读相关文档的情况下直接修改代码。

任务类型与必读文档快速映射：
- 日常编码 → 编码规范 + 命名规则 + 专有名词词表
- 新模块开发 → 架构说明 + 模块设计规范 + 模块调用规范
- 接口对接 → API/SDK 文档 + 模块调用规范 + 数据结构规范
- BUG 修复 → 架构说明 + 数据流说明 + 状态机说明
- 重构 → 架构说明 + 编码规范 + 模块设计规范 + 命名规则
```

注意事项：

1. **只追加不覆盖**：不删除或覆盖文件中已有的其他内容，在文件末尾追加上述段落。
2. **不存在则创建**：如果 `CLAUDE.md` 或 `AGENTS.md` 不存在于项目根目录，则创建并写入。
3. **兼容性**：如用户使用其他 Coding Agent，按相同格式创建对应的规则文件并追加指引。
4. **路径一致性**：所有指引中的文档路径必须与 `docs/` 目录下实际生成的文件路径一致。

## 新增需求开发

> 流程总览：🔒 阶段 A → 🔄 阶段 B → 🔒 文档审核 → 🔄 阶段 C → 🔄 阶段 D → 🔄 阶段 E

### 阶段 A：完善需求 🔒 介入

**必须等待用户确认需求完整后才可继续。**

必须先使用 brainstorming，与用户讨论需求，不进行实施。关键提示词模板：

```text
需求：<用户的原始需求>

使用头脑风暴技能帮我完善需求，只需要跟我讨论需求不需要进行实施。如遇不确定之处，务必跟我确认清楚，严禁私自决策！如发现需求有需补充之处，提供可选方案并附上简要说明和推荐供我选择。
```

持续多轮澄清，直到用户确认 Agent 已充分理解需求。

用户确认需求完整后，自动流转到阶段 B。

### 阶段 B：建立 OpenSpec 变更 🔄 自动

Agent 自行执行以下步骤，无需用户介入：

建立变更目录：

```text
/opsx-new <变更名称>
```

根据当前会话内容创建 OpenSpec 规范文件：

```text
/opsx-ff
```

生成后检查 `openspec/changes/<变更名称>/` 中是否包含需求、设计、规格和任务相关文件。缺失时先补齐规范，不进入编码。

### 🔒 文档审核（阶段 B 完成后暂停）

OpenSpec 规范文件生成后，**暂停自动推进**，将以下文件提交用户审核：

- `openspec/changes/<变更名称>/` 下的需求文档、设计文档、规格文件
- 如有不完善之处，与用户讨论修改后重新生成

用户确认文档无问题后，自动流转到阶段 C。

### 阶段 C：建立隔离开发环境 🔄 自动

使用 using-git-worktrees：

```text
规格文件都准备好了，建立一个隔离的 git worktree 进行开发，确保当前分支环境干净。
```

建立前检查当前工作区状态，避免把未提交改动带入隔离环境。

完成后自动流转到阶段 D。

### 阶段 D：微任务编排 🔄 自动

使用 writing-plans 读取变更目录下的需求、设计及规格文件，重写 `tasks.md`：

```text
读取 openspec/changes/<变更名称>/ 下的需求、设计及规格文件后修改该目录下的 tasks.md 文件。运用 writing-plans 能力，将其中的大任务拆解为粒度极细的微型任务，每项耗时控制在 2–5 分钟，适配后续严格的 TDD 开发流程。
```

如果 Agent 询问执行方式，不要直接选择自动实施；先进入下一阶段的新会话实施。

完成后自动流转到阶段 E。

### 阶段 E：TDD 执行循环 🔄 自动

强烈建议使用 `/new` 创建新会话。新会话只读取规范文件和 tasks，避免需求讨论上下文污染实施判断。

实施提示词模板：

```text
仔细阅读 openspec/changes/<变更名称>/ 目录下的 design.md 文件，充分理解需求和设计。
然后根据 openspec/changes/<变更名称>/ 目录下的 tasks.md 文件，依次对每一个任务都使用 test-driven-development 技能严格遵循 TDD 流程进行开发，并确保每一个微任务都经过充分测试，确保代码健壮且符合最佳实践。并且实现需要足够轻量化，改动影响范围要尽量小，只改动必须代码，严禁实施过程中扩展需求、扩大影响范围。你需要循环执行每一个任务计划，直到所有任务完成。
```

执行规则：

1. 每次只处理一个微任务。
2. 先写能失败的测试，确认失败原因符合预期。
3. 做最小实现让测试通过。
4. 通过后再重构，不增加额外行为。
5. 更新 `tasks.md` 中对应任务状态。
6. 进入下一个微任务前，确认当前微任务测试通过。

所有微任务完成后，自动流转到「验收与测试」。

## BUG 修复

> 流程总览：🔒 阶段 A → 🔄 阶段 B → 🔒 文档审核 → 🔄 阶段 C → 🔄 阶段 D

### 阶段 A：建立 OpenSpec 变更 🔒 介入

**如 BUG 复现条件、影响范围、期望行为不明确，必须先暂停向用户确认。**

使用：

```text
/opsx-propose 修改<模块名><功能名>，修复<问题摘要>：
1. 现状：<BUG描述>
2. 期望：<正常状态的描述>
```

如果 BUG 复现条件、影响范围、期望行为不明确，必须先向用户确认。

用户确认问题清晰后，自动执行变更创建。

### 阶段 B：建立隔离开发环境 🔄 自动

同新增需求开发，使用 using-git-worktrees 创建干净 worktree。完成后自动流转到阶段 C。

### 🔒 文档审核（阶段 B 完成后暂停）

OpenSpec 变更提案和设计文档生成后，**暂停自动推进**，将以下文件提交用户审核：

- `openspec/changes/<变更名称>/` 下的 proposal.md、design.md
- 如有不完善之处，与用户讨论修改后重新生成

用户确认文档无问题后，自动流转到阶段 C。

### 阶段 C：微任务编排 🔄 自动

使用 writing-plans 拆解 `tasks.md`：

```text
读取 openspec/changes/<变更名称>/tasks.md 文件。运用 writing-plans 能力，将其中的大任务拆解为粒度极细的微型任务，每项耗时控制在 2–5 分钟，适配后续严格的 TDD 开发流程。
```

完成后自动流转到阶段 D。

### 阶段 D：TDD 修复循环 🔄 自动

建议 `/new` 后执行：

```text
/opsx-apply 仔细阅读 openspec/changes/<变更名称>/ 目录下的 design.md、proposal.md 文件，充分理解需求和设计。
然后根据 openspec/changes/<变更名称>/ 目录下的 tasks.md 文件，依次对每一个任务都使用 test-driven-development 技能严格遵循 TDD 流程进行开发，并确保每一个微任务都经过充分测试，确保代码健壮且符合最佳实践。并且必须遵从最小实现原则，不要过度设计、修改范围不能过度扩散。你需要循环执行每一个任务计划，直到所有任务完成。
```

BUG 修复的 TDD 测试必须先复现缺陷；如果无法复现，不能直接改实现，必须继续调查或向用户索取复现信息。

所有修复任务完成后，自动流转到「验收与测试」。

## 验收与测试

> 流程总览：🔄 OpenSpec 验收 → 🔄 Agent 自我评审 → 🔒 人工评审 → 🔄 测试补全 → 🔒 人工验收

### 1. OpenSpec 验收 🔄 自动

```text
/opsx-verify
```

失败时先修复规范或实现偏差，再重新验证。通过后自动流转到 Agent 自我评审。

### 2. Agent 自我评审 🔄 自动

使用 requesting-code-review：

```text
所有任务已全部完成，使用 requesting-code-review 能力进行代码评审。
```

评审必须覆盖：

- 是否符合 OpenSpec 需求与设计
- 是否存在未完成 tasks
- 是否有过度设计或范围扩散
- 是否有测试缺口
- 是否有安全、数据一致性、兼容性风险

评审通过后自动流转到人工评审。

### 3. 人工评审 🔒 介入

**暂停自动推进**，将 Agent 评审报告和修改文件清单提交用户审查。要求用户审查 Agent 修改的文件。没有用户确认，不提交、不合并、不清理 worktree。

用户确认通过后，自动流转到测试补全。

### 4. 测试补全 🔄 自动

根据本次变更文档编写测试用例：

```text
根据 openspec/changes/<变更名称>/ 目录下的本次变更的相关文档，针对本次完成的工作编写完善的测试用例，要求测试覆盖 100% 的变更，要求实际启动项目然后对功能、接口、页面等进行测试，测试用例需考虑所有的正常流和异常流，使用 pytest 以及自动化测试脚本帮助你完成测试工作。本次测试文档放置 ./tests/changes/<变更名称>/ 目录下，并检查是否需要更新 ./tests/ 下的测试文档和测试脚本等内容。如果 ./tests/ 下没有内容或路径不存在，为当前的项目撰写测试文档和自动化测试脚本并保存在该目录。
```

人工审查测试文档后，再执行测试：

```text
根据 @./tests/changes/<变更名称>/ 目录下的测试文档和脚本，对本次变更进行测试，并整理测试报告。
```

测试完成后，进入 🔒 人工验收环节。

### 5. 人工验收 🔒 介入

**暂停自动推进**，将测试报告、验收摘要提交用户：

- 测试覆盖率和通过率
- 关键功能验证结果
- 已知问题列表（如有）

用户确认验收通过后，自动流转到「分支合并」。

## 分支合并 🔄 自动

人工验收通过后自动执行。只有在 OpenSpec 验收、Agent 自评、人工评审和人工验收都通过后才能合并。

新增需求合并提示词：

```text
审查没有问题，提交工作分支，撰写 commit 时遵从约定式提交规范，然后清理 Worktree。
```

BUG 修复合并提示词：

```text
审查没有问题，把修改合并到 <特性分支名> 分支，撰写 commit 时遵从约定式提交规范，然后清理 Worktree。
```

提交前必须检查：

```shell
git status
git diff
git log --oneline -10
```

只暂存本次变更相关文件，不提交密钥、临时产物、无关格式化改动。

## 归档与图谱更新 🔄 自动

合并完成后自动执行归档。

完成合并后归档 OpenSpec：

```text
/opsx-archive
```

需要更新项目知识图谱时：

```text
/graphify . --update
```

归档后可引导 Agent 做复盘：

- 本次变更中哪些约束有效？
- 是否出现重复错误或可沉淀的经验？
- 是否需要创建新 skill 或更新项目长期记忆？
- 是否需要补充 OpenSpec 规范模板或测试模板？

## 常见错误与纠正

| 错误 | 纠正 |
|---|---|
| 直接改代码，没有 OpenSpec 变更 | 停止实施，先创建 `/opsx-new` 或 `/opsx-propose` |
| 需求未确认就自行补全方案 | 回到 brainstorming，列选项让用户选择 |
| 在原工作区直接开发 | 停止，检查状态并创建 git worktree |
| tasks.md 任务过大 | 使用 writing-plans 拆到 2–5 分钟微任务 |
| 写实现后再补测试 | 违反 TDD，回退实现，从失败测试开始 |
| 为了“更通用”扩展功能 | 删除扩展，只保留规格要求的最小实现 |
| 只跑单元测试不做实际启动验证 | 按测试文档启动项目，覆盖功能、接口、页面和异常流 |
| Agent 自评后直接合并 | 必须等待人工评审确认 |

## Agent 执行边界

当用户只是要求“制作计划”“完善需求”“建立规范”时，不进入编码实施。

当用户要求“开始执行”但缺少 OpenSpec 变更目录、tasks.md 或 worktree 时，先指出缺口并补齐流程。

当用户要求跳过测试、评审或归档时，说明风险并请求明确确认；若项目要求强约束质量优先，应建议不要跳过。

当命令类能力（如 `/opsx-*`、`/graphify`）在当前环境不可直接调用时，明确告诉用户需要在支持这些命令的 OpenCode 会话中执行，并给出完整命令。
