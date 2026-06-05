# oh-my-opencode-slim 生产级设计指引

## 1. 文档定位

本文档基于 `docs/examples/oh-my-opencode-slim` 的源码、codemap、用户文档、测试分布和工程配置，提炼一套可复现、可落地的生产级设计指引。后续做需求分析、方案设计、任务拆解和验收时，应先按本文档判断需求应该落在哪个运行面、哪些模块要改、哪些边界不能破坏，再进入编码阶段。

本文档不复述示例项目的全部功能，而是抽取它可复用的工程方法：

- 把 Coding Agent 增强层设计为宿主运行时的插件，而不是替代宿主。
- 用组合根统一装配 agents、tools、MCPs、hooks、commands、session managers。
- 用 schema、配置加载、测试和文档共同定义产品契约。
- 把复杂运行时行为拆成可测试的状态机、小型工厂和纯工具函数。
- 在并发、会话生命周期、权限、外部网络、文件写入和兼容迁移上默认保守。

## 2. 分析依据和复现方法

后续分析类似项目时，按下面顺序复现本次分析。

| 顺序 | 读取对象 | 目的 |
|---|---|---|
| 1 | `codemap.md`、`src/codemap.md` | 获取系统职责、入口、目录边界和推荐阅读顺序。 |
| 2 | `package.json`、`tsconfig.json`、`biome.json` | 确认技术栈、构建/测试命令、类型策略、格式策略。 |
| 3 | `src/index.ts` | 确认真实组合根、注册顺序、默认值、健康检查和运行时 hook 编排。 |
| 4 | `src/config/codemap.md`、`src/config/schema.ts` | 确认配置契约、兼容迁移、默认值、生成 schema 的事实源。 |
| 5 | `src/agents/codemap.md`、`src/agents/orchestrator.ts` | 确认 agent 角色、委派策略、提示词覆盖和权限模型。 |
| 6 | `src/tools/codemap.md`、`src/hooks/codemap.md` | 确认工具能力、命令能力、消息/系统/事件 hook 的边界。 |
| 7 | `src/multiplexer/codemap.md`、`src/council/codemap.md`、`src/interview/codemap.md` | 确认复杂状态机、并发、恢复、外部 UI 和生命周期处理。 |
| 8 | `docs/*.md`、`README.zh-CN.md`、`AGENTS.md` | 确认用户承诺、开发约定和文档/实现是否存在漂移。 |
| 9 | `*.test.ts` 分布 | 确认哪些行为被测试固化，新增需求需要补哪些验证。 |

重要原则：当用户文档、README、codemap、源码和测试不一致时，设计分析按源码、schema、测试、组合根的当前事实为准，并把文档同步列为交付范围。示例中 `src/cli/codemap.md` 明确指出 CLI 已经是非交互式安装流程，而部分用户文档仍有历史 TUI 术语；这类差异必须在需求阶段暴露。

## 3. 示例项目的核心设计抽象

### 3.1 插件增强层，而不是宿主替代品

`oh-my-opencode-slim` 的定位是 OpenCode 插件。它不重写 OpenCode 的核心 agent、tool、session、MCP 和 provider 机制，而是在 `@opencode-ai/plugin` 的注册面上附加：

- 专家 agent 注册和 orchestrator 提示词。
- council 多模型会话编排。
- webfetch、AST-grep、subtask 等工具。
- prompt/message/system/event/command/tool hook。
- tmux/zellij 可视化。
- installer CLI、技能包和配置 schema。

设计新功能时应保持这个边界：能通过宿主 API、插件注册、hook、工具或配置适配完成的，不应引入“接管宿主”的架构。

### 3.2 组合根统一装配

`src/index.ts` 是唯一运行时组合根。它负责：

- 加载并合并配置。
- 创建 agent 定义和 runtime model fallback chain。
- 初始化 depth tracker、multiplexer manager、council manager、interview manager、preset manager、divoom manager。
- 注册 tools、MCPs、commands 和 hooks。
- 执行健康检查和 jsdom 探测。
- 将用户配置与插件默认 agent/MCP/permission 合并。

后续设计必须先回答：新能力应接入 `src/index.ts` 的哪个注册面？

| 注册面 | 适合需求 | 不适合需求 |
|---|---|---|
| `agent` | 新专家角色、agent prompt、权限/MCP/技能策略。 | 纯工具能力、纯配置迁移。 |
| `tool` | LLM 可调用的显式能力，如 fetch、search、council、subtask。 | 不需要 LLM 主动调用的后台行为。 |
| `mcp` | 外部服务连接器和工具集合。 | 需要复杂本地状态机的流程。 |
| `config` hook | 修改 OpenCode 运行时配置、注册 slash command、合并 agent/MCP 权限。 | 每轮消息变换。 |
| `event` hook | session lifecycle、status、message update、permission/question 状态。 | 修改工具参数。 |
| `tool.execute.before` | 工具输入修复、路径校验、别名解析。 | 工具完成后的用户提示。 |
| `tool.execute.after` | 工具失败恢复、输出补充、状态记录。 | 需要阻止工具执行的安全检查。 |
| `experimental.chat.messages.transform` | 改写用户消息、过滤技能、阶段提醒、图片转交。 | Provider 系统消息兼容。 |
| `experimental.chat.system.transform` | 注入系统提示、session goal、resumable session 上下文，并最终折叠系统消息。 | 用户可见命令输出。 |
| `command.execute.before` | slash command 直出，不经过 LLM。 | LLM 工具调用。 |

### 3.3 schema 是产品契约

`src/config/schema.ts` 和 `src/config/council-schema.ts` 是配置事实源，`scripts/generate-schema.ts` 生成发布物 `oh-my-opencode-slim.schema.json`。设计配置项时必须同步考虑：

- 用户 config 与项目 config 的合并优先级。
- JSONC 支持。
- 默认值是否由 schema、loader 或 runtime fallback 提供。
- 旧字段兼容、迁移、警告和文档说明。
- 是否要出现在安装 CLI 生成配置中。
- 是否需要更新 `docs/configuration.md`、README、schema 和测试。

示例中的 council 兼容路径是可复用范式：旧 `master` 字段被 schema 捕获为 `_deprecated` 和 `_legacyMasterModel`，运行时继续给出可理解的警告，但新设计不鼓励继续使用旧字段。

### 3.4 agent 是职责边界，不是装饰名称

示例项目的 agent 模型强调“该不该委派”而不只是“谁来回答”：

- `orchestrator`：理解需求、选择路径、拆分并行、集成、验证。
- `explorer`：只读搜索和代码定位。
- `librarian`：最新官方文档/API 查询。
- `oracle`：架构决策、复杂调试、代码审查、简化建议，只读。
- `designer`：用户可见 UI/UX 体验。
- `fixer`：边界清晰的执行，不做研究和架构判断。
- `council`：多模型共识和高风险决策。
- `observer`：图片、PDF、视觉材料分析。

设计新 agent 或修改 agent prompt 时，必须定义：

- 角色边界：做什么，不做什么。
- 触发条件：何时委派，何时由 orchestrator 自己处理。
- 权限：读、写、MCP、skills、tool 权限。
- 输出格式：是否需要结构化摘要。
- 成本和速度权衡。
- 与 orchestrator 提示词的关联描述。

### 3.5 tools 是显式能力，必须有安全边界

示例 tools 的共性是“输入校验 -> 可恢复执行 -> 输出塑形”：

- `apply_patch` rescue 在 native patch 前做路径边界、patch AST、模糊匹配和 fail-closed 阻断。
- `webfetch` 做 URL 标准化、权限提示、redirect allowlist、缓存、llms.txt 探测、二级模型降级。
- `ast_grep_search/replace` 做二进制发现、下载缓存、timeout、JSON 解析、语言提示。
- `council_session` 限制调用者、校验 parent session、调用 council manager。
- `subtask/read_session` 创建真实 child session，限制读取源 session，注入安全文件上下文，结束后 abort。

设计新 tool 时必须把用户输入、文件路径、网络、外部命令、session ID、provider 输出都当作不可信数据处理。

### 3.6 hooks 是运行时策略层，必须可组合

`src/hooks/` 的设计目标是让 `src/index.ts` 按确定顺序组合运行时策略。每个 hook 模块应通过 `create*Hook(ctx, config?)` 或 manager class 暴露生命周期回调，避免在模块加载时产生隐式副作用。

示例 hook 分层：

- 输入前处理：`apply-patch`、`task-session-manager`。
- 输出后处理：`delegate-task-retry`、`json-error-recovery`、`post-file-tool-nudge`、`todo-continuation`、`task-session-manager`。
- 消息变换：`filter-available-skills`、`phase-reminder`。
- 系统提示变换：`todo-continuation`、`post-file-tool-nudge`、`task-session-manager`、`session-goal`。
- 事件处理：foreground fallback、auto update、interview、multiplexer、divoom、session cleanup。

设计 hook 时先确定它应 fail-open 还是 fail-closed：

- 安全类和路径类检查应 fail-closed，例如 `apply_patch` 越界。
- 用户提示增强、恢复建议、nudge 类 hook 应 fail-open，避免阻断主任务。

### 3.7 session 是核心状态单位

示例项目大量功能围绕 session 生命周期构建：

- `SubagentDepthTracker` 防止无限嵌套。
- `MultiplexerSessionManager` 基于 `session.created/status/deleted` 打开、关闭、恢复 pane，并有 polling fallback。
- `SessionManager` 记忆当前 parent session 下每类 specialist 的可恢复 child session。
- `CouncilManager` 创建 councillor child session，提取结果后在 finally 中 abort。
- `subtask` 创建 bounded worker child session，并限制 worker 读取源 session。
- `interview` 在 session、markdown、dashboard cache 和本地服务之间同步状态。

后续涉及 session 的需求必须指定：

- 状态作用域：当前 session、parent session、child session、进程内、磁盘、跨进程。
- 创建条件：由用户命令、agent 工具调用、系统事件还是后台恢复触发。
- 清理条件：idle、deleted、timeout、missing、aborted、provider failure。
- 恢复策略：是否允许 resume、别名、LRU、polling fallback。
- 并发策略：是否允许重复 create/status 事件，如何去重和防竞态。

## 4. 运行时流程设计模型

### 4.1 启动流程

```mermaid
flowchart TD
  A["OpenCode loads plugin"] --> B["loadPluginConfig(directory)"]
  B --> C["createAgents + getAgentConfigs"]
  C --> D["build runtime model fallback chains"]
  D --> E["create managers and hooks"]
  E --> F["register tools, MCPs, agents"]
  F --> G["config hook merges runtime config"]
  G --> H["health check and async probes"]
```

设计检查点：

- 是否需要进入 config schema。
- 是否需要由 install CLI 生成默认配置。
- 是否影响 agent/MCP/tool 数量健康检查。
- 是否需要异步探测且不能阻塞启动。
- 是否在插件重载后仍需保留状态，例如 runtime preset。

### 4.2 用户请求流程

```mermaid
flowchart TD
  U["User message"] --> M["messages transform"]
  M --> S["system transform"]
  S --> O["orchestrator / selected agent"]
  O --> T["tool call or delegation"]
  T --> B["tool.execute.before"]
  B --> X["native/plugin tool execution"]
  X --> A["tool.execute.after"]
  A --> E["events update session state"]
  E --> R["agent response"]
```

设计检查点：

- 用户是否看得到这次改写或提示。
- 改写是否会重复注入。
- 是否需要保护内部 notification，不应被 phase reminder 等 hook 改写。
- 是否需要 provider 兼容处理，例如将多个 system message 折叠为一个。

### 4.3 委派和并行流程

```mermaid
flowchart TD
  O["orchestrator"] --> D{"Need delegation?"}
  D -->|No| O2["execute directly"]
  D -->|Named specialist| C1["child specialist session"]
  D -->|Bounded context-heavy work| C2["subtask child orchestrator"]
  D -->|High-risk decision| C3["council agent"]
  C3 --> P["parallel or serial councillors"]
  C1 --> R["summary/result"]
  C2 --> R
  P --> R
  R --> V["orchestrator integrates and verifies"]
```

设计检查点：

- 是否真的能并行，还是存在顺序依赖。
- parent context 是否需要细节，还是只需要 compact summary。
- 是否需要 depth 限制。
- 是否需要 tmux/zellij 可视化和清理。
- 是否需要 session reuse。

## 5. 需求分析指引

后续每个需求必须先写清楚以下内容，再进入编码。

### 5.1 需求卡片模板

```markdown
## 需求名称

### 用户目标
用户想完成什么，为什么现有能力不够。

### 触发入口
用户命令、agent 委派、tool 调用、hook 自动触发、CLI 安装、配置变更、后台事件。

### 运行面选择
agent / tool / hook / command / config / CLI / MCP / multiplexer / interview / docs / scripts。

### 范围
必须支持的行为、明确不支持的行为、默认值、兼容边界。

### 状态和副作用
状态作用域、读写文件、网络、外部进程、session 创建/清理、跨进程同步。

### 安全和权限
路径边界、权限提示、MCP/tool allow/deny、敏感信息、失败模式。

### 错误和降级
失败时返回什么、是否继续主流程、是否 retry、是否给用户可操作信息。

### 可观察性
日志、用户可见输出、metadata、诊断命令、health check。

### 验收
单元测试、集成/host smoke、构建、类型、lint、文档和 schema。
```

### 5.2 运行面决策表

| 需求特征 | 首选设计 | 示例依据 |
|---|---|---|
| 需要用户或 agent 显式调用一个能力 | tool 或 slash command | `webfetch`、`subtask`、`/preset`。 |
| 需要修改 prompt 或消息，但用户不需要看见 | chat transform hook | `phase-reminder`、`filter-available-skills`。 |
| 需要注入系统上下文 | system transform hook | `task-session-manager`、`session-goal`。 |
| 需要跟踪会话生命周期 | event hook + manager | `MultiplexerSessionManager`、`ForegroundFallbackManager`。 |
| 需要新专家职责 | agent factory + orchestrator prompt | `explorer`、`oracle`、`fixer`。 |
| 需要外部服务能力 | MCP 或 tool | built-in MCPs、`webfetch`。 |
| 需要安装时写配置 | CLI module | `src/cli/install.ts`、`config-io.ts`。 |
| 需要跨文件/跨 session 的复杂状态 | manager class + bounded maps | interview、multiplexer、session manager。 |
| 需要面向用户的长期配置 | schema + generated schema + docs | `PluginConfigSchema`。 |

### 5.3 设计粒度规则

新增功能不能只写“加一个 hook”或“加一个工具”。必须拆到可以独立测试的单元：

- 入口工厂：绑定 `ctx/config`，返回 OpenCode 可注册对象或回调。
- 领域类型：所有状态、输入、输出、错误类型集中定义。
- 纯函数：解析、格式化、匹配、策略判断尽量纯函数化。
- 副作用执行器：网络、文件、进程、session API 单独封装。
- 状态机：有 Map/Set/计时器的功能必须集中到 manager 或 hook state，不散落在组合根。
- 测试：纯函数和状态机优先单测，组合根仅验证注册和集成边界。

## 6. 模块边界指引

| 目录 | 设计职责 | 新需求落点 |
|---|---|---|
| `src/index.ts` | 组合根，不能承载业务细节。 | 只做初始化、注册、顺序编排、健康检查。 |
| `src/agents/` | agent prompt、权限、displayName、custom agent。 | 新专家、prompt override、委派描述。 |
| `src/config/` | schema、loader、preset、兼容、MCP 策略。 | 所有长期配置项、默认值、迁移。 |
| `src/tools/` | OpenCode tool 和 slash command 管理器。 | 显式工具能力、命令、工具输出。 |
| `src/hooks/` | runtime hook 策略和状态机。 | 自动提示、修复、session 追踪、失败恢复。 |
| `src/multiplexer/` | tmux/zellij 抽象和 pane 生命周期。 | 终端可视化、pane 清理、backend 扩展。 |
| `src/council/` | councillor child session 编排。 | 多模型并行/串行、聚合、重试、超时。 |
| `src/interview/` | `/interview` 状态、文档、HTTP UI、dashboard。 | 需求访谈、跨进程 UI 同步、markdown artifact。 |
| `src/mcp/` | 内置 MCP registry。 | 外部 MCP 定义、禁用列表、headers。 |
| `src/utils/` | 跨模块小工具和共享状态 helper。 | session、polling、env、logging、compat 等通用能力。 |
| `src/cli/` | 安装、配置写入、provider preset、技能安装。 | 用户 bootstrap 和 config generation。 |
| `scripts/` | 构建/发布校验、schema 生成。 | release artifact、host smoke、schema 验证。 |
| `docs/` | 用户文档。 | 行为、配置、命令、排障、使用流程。 |

规则：除 `src/index.ts` 外，任何模块不应隐式依赖组合根的局部变量。需要共享能力时，通过工厂参数、类型、config 或 utils 显式传入。

## 7. 生产级设计原则

### 7.1 默认保守

- 不确定路径是否在 workspace 内：拒绝。
- 不确定 redirect 是否被允许：拒绝。
- 不确定 patch 是否匹配唯一位置：拒绝。
- 不确定 child session 是否还存在：丢弃 stale state，回退新 session。
- 不确定 provider 是否支持多 system message：折叠为单 system message。
- 不确定 hook 是否是安全关键：先分类 fail-open/fail-closed。

### 7.2 可恢复但不掩盖错误

示例项目不是简单吞错，而是区分恢复路径：

- council 只对空响应 retry，timeout 和普通失败直接记录。
- webfetch secondary model 失败时降级为原始 fetch 内容。
- multiplexer 同时依赖事件和 polling fallback，避免 pane 泄漏。
- post-tool hook 捕获自身异常并记录，避免阻断用户主流程。
- plugin init 失败会 log 并通过 app logger 提醒，而不是静默加载空插件。

设计新功能时要为每种失败定义“继续、重试、降级、阻断、提示”的策略。

### 7.3 状态必须有边界和清理

任何 Map/Set/计时器/文件缓存都必须写明：

- key 是什么。
- value 的生命周期。
- 最大容量或 TTL。
- 创建和更新时机。
- 清理事件。
- 并发重复事件如何处理。
- 插件重载或进程退出后的行为。

示例可参考：

- `SessionManager` 按 `{parentSessionId, agentType}` 分组，限制每类 specialist 最近 session 数。
- `MultiplexerSessionManager` 有 `sessions`、`knownSessions`、`spawningSessions`、`closingSessions`，并用 shared state 防止多实例重复 pane。
- `interview/dashboard` 使用 token、cache、pending answer、TTL 和 markdown frontmatter 做跨进程恢复。

### 7.4 用户承诺必须可验证

设计文档中的每个用户承诺都要能落到以下至少一个证据：

- schema 约束。
- 单元测试。
- 工具/命令输出。
- 日志或 metadata。
- 用户文档。
- release artifact 验证。

例如“council 部分失败仍可综合成功结果”对应 `council-manager.test.ts` 的 mixed success/failure 测试；“apply_patch 不越界”对应 apply-patch hook 的路径校验和相关测试；“session reuse 有上限”对应 `sessionManager.maxSessionsPerAgent` schema、文档和 hook 测试。

### 7.5 文档和实现一起设计

示例项目有 README、多语言 README、`docs/*.md`、`codemap.md`、`AGENTS.md`、schema 和 tests。后续需求如果改变以下任一项，必须把文档列入交付：

- 用户命令或工具名称。
- 配置项、默认值、范围。
- agent 触发条件、权限、输出格式。
- session 生命周期、超时、重试、恢复。
- 安装流程或 provider preset。
- 外部依赖和排障步骤。

## 8. 常见需求映射示例

### 8.1 新增一个后台自动提醒

设计判断：

- 入口是 message/system/event hook，不是 tool。
- 如果提醒只影响 LLM 上下文，用 `experimental.chat.messages.transform` 或 system transform。
- 需要防重复注入。
- 需要跳过内部 notification。
- 如果 hook 失败，应 fail-open 并记录。

交付范围：

- `src/hooks/<feature>/index.ts`
- `src/hooks/<feature>/index.test.ts`
- `src/hooks/index.ts`
- `src/index.ts` 注册顺序
- 配置 schema 和 docs，如果需要开关

### 8.2 新增一个外部网页/文件工具

设计判断：

- 入口是 tool。
- 需要权限提示、URL/path 标准化、redirect 或 realpath 边界。
- 需要缓存或 timeout。
- 需要二进制/文本分支。
- 输出应包含用户可读文本和必要 metadata。

交付范围：

- `src/tools/<feature>/types.ts`
- `src/tools/<feature>/tool.ts`
- `src/tools/<feature>/network.ts` 或 IO helper
- `src/tools/<feature>/utils.ts`
- `src/tools/index.ts`
- `src/index.ts`
- docs/tools 或独立 guide
- 单测覆盖权限、错误、降级、输出格式

### 8.3 新增一个可配置专家 agent

设计判断：

- 是否真的需要新 agent，还是现有 `oracle/fixer/explorer` 可覆盖。
- 是否需要 read-only 或 write 权限。
- 是否需要 MCP/skills 默认 allowlist。
- 是否需要 displayName、custom prompt、orchestratorPrompt 兼容。

交付范围：

- `src/agents/<agent>.ts`
- `src/agents/index.ts`
- `src/config/constants.ts`
- `src/config/agent-mcps.ts`
- agent tests
- README/docs agent section

### 8.4 新增一个 session 可恢复能力

设计判断：

- 状态是否 parent-scoped。
- 是否要跨进程或只在内存。
- session 删除、missing、idle 后如何清理。
- 是否要给 orchestrator 注入系统提示。
- 是否影响 multiplexer pane。

交付范围：

- manager 或 hook state 模块
- event hook
- system/message transform
- `utils/session*` helper
- 并发、删除、stale、容量、重复事件测试

## 9. 设计验收清单

需求方案通过前，逐项确认：

- 已明确用户目标、触发入口、运行面和不做范围。
- 已选择 agent/tool/hook/command/config/CLI/MCP 中的最小合适入口。
- 已列出要修改的目录和每个文件的职责。
- 已定义配置项、默认值、范围、兼容迁移和文档位置。
- 已定义状态作用域、容量、清理事件和并发去重策略。
- 已定义路径、网络、外部命令、权限和敏感信息边界。
- 已定义错误策略：阻断、重试、降级、提示或 fail-open。
- 已定义可观察性：日志、用户输出、metadata、诊断命令。
- 已定义测试矩阵，至少覆盖 happy path、边界、失败、兼容。
- 已定义需要同步的 README、docs、schema、release 验证。
- 已确认不会把业务逻辑堆进 `src/index.ts`。
- 已确认不会扩大宿主边界或绕过 OpenCode 原生能力。

## 10. 反模式

以下设计应被拒绝或重写：

- 在 `src/index.ts` 内直接写业务状态机。
- 新增配置但不更新 schema、generated schema、docs 和 loader 默认值。
- 新增 tool 但没有路径/URL/权限/timeout/错误策略。
- 新增 hook 但没有说明注册顺序和 fail-open/fail-closed。
- 新增 agent 但没有 “delegate when / do not delegate when”。
- session 状态没有容量上限、TTL 或 cleanup。
- provider 输出、tool output、外部命令 stdout 未经解析和边界处理直接信任。
- 为了兼容旧字段静默改变语义，而不记录 deprecated metadata 或用户提示。
- 用户文档描述了行为，但源码、schema 或测试无法验证。

## 11. 后续需求分析使用方式

每个新需求建议按下面产出顺序推进：

1. 写需求卡片。
2. 用运行面决策表确定入口。
3. 画出启动、请求、tool/hook/session 流程中受影响的节点。
4. 列出模块边界和文件职责。
5. 写错误、权限、状态、兼容和文档策略。
6. 写测试矩阵。
7. 再进入编码指引文档中的实现流程。

只有当以上内容能被具体文件、具体命令和具体验收项支撑时，需求才算达到可编码状态。
