# 轻量化动态工作流引擎设计方案

## 1. 背景

Claude Code 的 dynamic workflows 把复杂工程任务从“单个 Agent 在对话里逐步调度”升级为“由工作流脚本/定义持有计划，运行时并行调度多个子 Agent，并在合并前做验证”。这种模式适合代码库级审计、大规模迁移、多角度方案评估、长时间修复循环等任务。

本方案结合 Claude dynamic workflows 的理念，以及 `docs/examples/Archon` 中的 workflow、provider adapter、DAG executor、event store 和 orchestrator 设计，提出一套作为 CodingAgent 增强层使用的轻量化动态工作流引擎。它的定位类似 oh-my-opencode-slim 之于 OpenCode、oh-my-codex 之于 Codex、oh-my-openagent 之于多 Agent 工具链：不替代、不接管、不干涉底层 CodingAgent 的内部能力，只提供可插拔的工作流编排、索引注入、临时工作流创建与固化能力。

核心目标不是复制 Archon 的完整平台，而是抽取其可复用思想：

- 工作流以 YAML 文件表达，便于人类审阅和版本管理。
- 主 Agent 每轮接收用户提示词时动态加载工作流索引，把可用工作流作为上下文注入提示词。
- 主 Agent 先快速分析需求并匹配工作流。
- 多匹配时询问用户选择。
- 无匹配时调用工作流创建 skill 生成临时工作流。
- 临时工作流不进入索引，只有用户明确保存时才优化并归档。
- 底层 CodingAgent 工具通过 AgentProvider Adapter 接入，优先适配 OpenCode 和 Codex。
- 工作流只描述任务委派、依赖、命令提示词和执行约束，不直接选择底层 CodingAgent 实现。
- 多智能体编排能力通过 Plugin API 扩展，作为 CodingAgent 的增强插件运行。

## 2. 设计依据

### 2.1 Claude Dynamic Workflows 启示

根据 Claude 官方博客和文档，dynamic workflows 的关键特征包括：

- 适用于单个 Agent 一轮难以完成的复杂任务，如大型迁移、代码库级审计、多角度方案验证。
- Workflow 会根据任务拆解子任务，并行扇出到多个 subagents。
- 中间结果由工作流运行时保存，而不是全部堆在主对话上下文里。
- 子 Agent 结果需要独立检查、互相反驳或交叉验证，再折叠成最终答案。
- 运行过程需要可观察、可暂停/恢复，并提示 token 和成本风险。
- 工作流可以被保存为可复用命令。
- Claude 文档特别强调：workflow 与 subagents、skills、agent teams 的差别在于“计划由脚本/运行时持有”，而不是由主对话逐轮持有。

本方案借鉴这些原则，但选择 YAML DSL 加轻量运行时，而不是直接依赖某个厂商的 workflow script runtime。

### 2.2 Archon 源码启示

`docs/examples/Archon` 中值得借鉴的设计点：

- `packages/workflows/src/schemas/workflow.ts`：workflow root schema，包含 `name`、`description`、`provider`、`model`、`tags`、`requires`、`worktree`、`persist_sessions` 等配置。本方案借鉴其 schema 管理方式，但不在 workflow 或 node 层暴露 provider 选择。
- `packages/workflows/src/schemas/dag-node.ts`：节点以 `command`、`prompt`、`bash`、`script`、`loop`、`approval`、`cancel` 互斥表达，并支持 `depends_on`、`when`、`trigger_rule`、`retry`、`idle_timeout`、`skills`、`agents` 等字段。
- `packages/workflows/src/workflow-discovery.ts`：按 bundled、global、project 三层发现工作流，并通过同名覆盖实现优先级。
- `packages/workflows/src/router.ts`：将可用 workflow 列表构造成路由提示词，让主 Agent 输出 `/invoke-workflow`。
- `packages/workflows/src/dag-executor.ts`：DAG 拓扑分层执行，同层节点并发运行，节点输出可通过 `$node.output` 传递给下游。
- `packages/workflows/src/store.ts` 与 migrations：run、event、node session 分离，事件轻量持久化，详细日志可写 JSONL。
- `packages/providers/src/types.ts`：通过 `IAgentProvider` 和 capabilities 抽象不同 CodingAgent。
- `packages/providers/src/registry.ts`：provider 注册表使 Claude、Codex、OpenCode、Pi、Copilot 等能力可插拔。
- `packages/providers/src/codex/capabilities.ts`：Codex 支持 session resume、MCP、structured output、env injection，但不支持 Archon 中 Claude 风格 inline agents/skills/hooks。
- `packages/providers/src/community/opencode/capabilities.ts`：OpenCode 支持 session resume、MCP、hooks、skills、agents、tool restrictions、structured output、env injection。
- `packages/core/src/orchestrator/prompt-builder.ts`：把项目和可用工作流动态注入 orchestrator prompt。

本方案保留 Archon 的“YAML DAG + AgentProvider Adapter + Event Store + Prompt Injection”骨架，但简化数据库、Web UI、worktree 管理和大型平台能力，并把 provider 选择下沉到宿主插件和适配器层。

## 3. 设计目标

### 3.1 必须满足

- 支持轻量 YAML 工作流定义。
- 支持 `index.yaml` 工作流索引。
- 主 Agent 每次处理用户提示词前动态加载 `index.yaml`，并把工作流摘要注入主 Agent 提示词。
- 主 Agent 对用户需求做快速分析并匹配工作流。
- 匹配多个工作流时，必须询问用户选择，不自动执行。
- 未匹配时，调用工作流创建 skill 生成临时工作流。
- 临时工作流以 `<workflow_name>_tmp.yaml` 命名。为兼容用户原始描述，实现层也应接受 `<wrokflow_name>_tmp.yaml` 作为文档占位拼写，但实际字段和代码命名统一使用 `workflow_name`。
- 临时工作流不写入 `index.yaml`。
- 当用户发送 `/saveWorkflow` 或提示词明确表达保存意愿时，读取临时工作流，根据当前 session 执行情况优化后保存为 `<workflow_name>.yaml`，并归档到 `index.yaml`。
- 如果当前 session 存在多个临时工作流，列出候选项让用户选择保存哪个。
- 引擎作为 CodingAgent 的可插拔增强层，不接管底层 CodingAgent 的内部 Agent、skills、tools、session 和权限模型。
- 工作流和节点不直接声明 `provider`，底层 OpenCode、Codex 或未来工具由宿主插件的 AgentProvider Adapter 负责适配。
- `agent` 类型节点可配置 `agent` 名称，表示将该节点委派给底层 CodingAgent 中的指定 Agent 执行。
- `agent` 类型节点可配置 `command` 名称，运行时读取 `commands/<command_name>.md` 并追加到被委派 Agent 的提示词中。
- Agent 节点最终提示词必须按固定顺序组合：Agent 原生提示词、工作目标说明和委派背景提示词、工作文件使用说明、状态汇报提示词、command 提示词、node.prompt 用户个性提示词。
- AgentProvider Adapter 优先支持 OpenCode 和 Codex。
- 支持 oh-my-opencode-slim、oh-my-openagent、oh-my-codex 等多智能体编排插件。

### 3.2 应该满足

- 支持 DAG 依赖、并行执行、条件分支、循环、人工确认、重试、超时。
- 支持 Agent 输出结构化结果。
- 支持节点输出引用。
- 支持运行事件、状态和日志持久化。
- 支持运行中断后的恢复。
- 支持 AgentProvider capability 检查，避免把不支持的字段静默传给底层 CodingAgent。
- 支持按项目、用户、插件三层加载工作流。

### 3.3 暂不追求

- 不构建完整 Web UI。
- 不强制引入数据库，MVP 使用文件存储即可。
- 不实现 Claude Code 原生 dynamic workflow runtime。
- 不要求所有 AgentProvider Adapter 都支持同等能力。
- 不在核心引擎中内置或重写具体 CodingAgent 的内部 Agent 行为。

## 4. 总体架构

```mermaid
flowchart TD
  U["User Prompt"] --> M["Main Agent Prompt Middleware"]
  M --> I["WorkflowIndexLoader"]
  I --> P["Workflow Index Prompt Section"]
  P --> A["Main Agent Quick Analysis"]
  A --> R["WorkflowMatcher"]
  R -->|Single Match| X["WorkflowRuntime.execute"]
  R -->|Multiple Matches| Q["Ask User to Choose"]
  R -->|No Match| C["WorkflowCreationSkill"]
  C --> T["<workflow_name>_tmp.yaml"]
  X --> D["DAG Executor"]
  D --> N1["Agent Node"]
  D --> N2["Skill Node"]
  D --> N3["Script/Shell Node"]
  D --> N4["Approval Node"]
  N1 --> CML["CommandLoader"]
  CML --> APC["AgentPromptComposer"]
  APC --> G["AgentProviderAdapter"]
  G --> OC["OpenCode Adapter"]
  G --> CX["Codex Adapter"]
  G --> OA["OpenAgent Adapter"]
  D --> E["Run Event Store"]
  D --> L["JSONL Session Trace"]
  U -->|/saveWorkflow or save intent| S["WorkflowSaveService"]
  S --> T
  S --> O["WorkflowOptimizer"]
  O --> W["<workflow_name>.yaml"]
  O --> IDX["index.yaml"]
```

## 5. 目录布局

推荐默认目录为 `.oh-my-agent/workflows`，各插件可通过配置覆盖。

```text
.oh-my-agent/
  workflows/
    index.yaml
    bugfix.yaml
    review.yaml
    migration.yaml
    tmp/
      bugfix_tmp.yaml
      review_legacy_auth_tmp.yaml
    runs/
      20260604-abc123/
        run.json
        events.jsonl
        trace.jsonl
        artifacts/
  commands/
    analyze-code.md
    implement-change.md
    review-code.md
```

设计说明：

- `index.yaml` 只记录可复用工作流。
- `tmp/` 存放临时工作流，不参与常规索引。
- `runs/` 存放运行记录、事件和 session trace。
- `commands/` 存放结构化命令提示词，文件名为 `<command_name>.md`。
- 工作流文件可以在项目级目录、用户级目录和插件级目录中发现。

发现优先级：

1. 插件内置 workflow pack。
2. 用户级 workflow root，如 `~/.oh-my-agent/workflows`。
3. 项目级 workflow root，如 `<repo>/.oh-my-agent/workflows`。

同名工作流优先级：项目级覆盖用户级，用户级覆盖插件内置。

## 6. 核心模块

### 6.1 WorkflowIndexLoader

职责：

- 读取 `index.yaml`。
- 校验索引结构。
- 按插件、用户、项目三层合并索引。
- 生成紧凑 prompt section。
- 缓存文件 mtime，避免每轮重复解析。

### 6.2 WorkflowPromptInjector

职责：

- 在主 Agent 接收用户提示词前加载 workflow index。
- 将工作流索引摘要加入主 Agent system/developer prompt。
- 注入路由规则和保存规则。
- 控制 token，默认只注入 name、description、triggers、tags、when_to_use、when_not_to_use。

### 6.3 WorkflowMatcher

职责：

- 对用户提示词做快速分析。
- 根据显式命令、名称、触发词、标签、语义摘要进行候选匹配。
- 输出 `none`、`single` 或 `multiple`。
- 多匹配时返回候选列表和推荐理由。

### 6.4 WorkflowCreationSkill

职责：

- 当无匹配工作流时，由主 Agent 调用该 skill 创建临时工作流。
- 根据用户需求、当前项目上下文、可用 Agent 名称、commands 和插件能力生成 `<workflow_name>_tmp.yaml`。
- 临时工作流写入 `tmp/`，不更新 `index.yaml`。
- 生成后可以立即执行，或等待用户确认。

### 6.5 WorkflowSaveService

职责：

- 响应 `/saveWorkflow` 或保存意图。
- 查找当前 session 的临时工作流。
- 多个临时工作流时询问用户选择。
- 读取运行 trace、事件、用户反馈和失败记录。
- 调用 WorkflowOptimizer 优化临时工作流。
- 保存为 `<workflow_name>.yaml`。
- 原子更新 `index.yaml`。

### 6.6 WorkflowRuntime

职责：

- 加载工作流 YAML。
- 校验 DAG。
- 创建 run。
- 执行节点。
- 记录事件和日志。
- 管理暂停、恢复、取消。
- 聚合最终结果。

### 6.7 AgentProviderRegistry

职责：

- 注册 OpenCode、Codex、OpenAgent 等 AgentProvider Adapter。
- 暴露统一 AgentProviderPort。
- 提供 capability 查询。
- 在执行前警告或拒绝不支持的节点字段。
- 根据宿主 CodingAgent 和插件配置解析可用 Agent 名称。

### 6.8 CommandLoader

职责：

- 从 `commands/<command_name>.md` 读取结构化命令提示词。
- 支持插件内置、用户级、项目级三层命令发现。
- 校验 command 名称和文件路径，避免任意文件读取。
- 将 command 文档作为 Agent 节点提示词组合的一部分。

### 6.9 AgentPromptComposer

职责：

- 为每个 Agent 节点生成最终委派提示词。
- 保持固定提示词拼接顺序，避免 workflow prompt 覆盖 Agent 原生角色。
- 注入工作目标、委派背景、工作文件使用说明和状态汇报要求。
- 将 `commands/<command_name>.md` 内容追加到通用委派说明之后。
- 将 `node.prompt` 作为用户个性化补充放在最后。

### 6.10 PluginRegistry

职责：

- 注册 oh-my-opencode-slim、oh-my-openagent、oh-my-codex 等插件。
- 插件可提供 AgentProvider Adapter、workflow pack、skills、commands、prompt middleware、node executor。
- 核心引擎只依赖插件接口，不依赖插件内部实现。

## 7. `index.yaml` 设计

```yaml
version: 1
updated_at: "2026-06-04T00:00:00Z"

workflows:
  - name: code-review
    file: code-review.yaml
    description: "对当前变更进行多 Agent 代码评审，输出按严重程度排序的问题列表。"
    tags: [review, code-quality, agent]
    triggers:
      slash_commands: ["/reviewWorkflow"]
      phrases:
        - "代码评审"
        - "review this change"
        - "检查这次改动"
    when_to_use:
      - "用户希望审查已有代码或当前 diff"
      - "用户希望从正确性、安全性、测试缺口角度找问题"
    when_not_to_use:
      - "用户只是询问某段代码的解释"
      - "用户明确要求直接修改代码"
    inputs:
      required: [target]
      optional: [focus, severity]
    agent_preferences:
      - reviewer
      - security-reviewer
    safety:
      requires_approval: false
      mutates_workspace: false
```

索引只包含路由所需摘要，不包含完整节点定义。这样主 Agent prompt 更短，工作流执行时再读取对应 YAML。

## 8. 工作流 YAML 设计

```yaml
version: 1
name: code-review
description: |
  对指定代码范围进行多 Agent 评审。适用于 PR、自测前检查、重构风险识别。

max_concurrency: 4
max_nodes: 50
timeout_ms: 1800000

metadata:
  indexable: true
  created_by: user
  saved_from_tmp: false

params:
  target:
    type: string
    required: true
  focus:
    type: string
    required: false

nodes:
  - id: collect_context
    type: agent
    agent: analyst
    command: analyze-code
    prompt: |
      读取目标范围：{{params.target}}。
      总结涉及模块、关键文件、测试和风险点。
    output_schema:
      type: object
      required: [summary, files, risk_areas]
    context: fresh

  - id: correctness_review
    type: agent
    agent: reviewer
    command: review-code
    depends_on: [collect_context]
    prompt: |
      基于 $collect_context.output，从正确性和边界条件角度审查代码。
    context: fresh

  - id: security_review
    type: agent
    agent: security-reviewer
    command: review-security
    depends_on: [collect_context]
    prompt: |
      基于 $collect_context.output，从安全和权限角度审查代码。
    context: fresh

  - id: synthesize
    type: agent
    agent: reviewer
    command: synthesize-review
    depends_on: [correctness_review, security_review]
    trigger_rule: none_failed_min_one_success
    prompt: |
      合并以下评审结果，按 P0/P1/P2/P3 排序，去重并给出文件位置：

      正确性评审：
      $correctness_review.output

      安全评审：
      $security_review.output
```

### 8.1 节点类型

| 类型 | 作用 | 是否依赖 CodingAgent |
| --- | --- | --- |
| `agent` | 委派给底层 CodingAgent 中的指定 Agent 执行自然语言任务 | 是 |
| `skill` | 调用已注册 skill，如 workflow 创建、测试生成 | 可选 |
| `script` | 执行受控 JS/Python 脚本 | 否 |
| `shell` | 执行受控 shell 命令 | 否 |
| `approval` | 暂停并等待用户确认 | 否 |
| `loop` | 重复执行子节点直到满足条件 | 可选 |
| `router` | 根据结构化输出选择后续路径 | 否 |
| `workflow` | 嵌套调用另一个 workflow | 可选 |

### 8.2 公共字段

```yaml
id: string
type: agent | skill | script | shell | approval | loop | router | workflow
depends_on: string[]
when: string
trigger_rule: all_success | one_success | none_failed_min_one_success | all_done
agent: string
command: string
context: fresh | shared | persisted
prompt: string
output_schema: object
allowed_tools: string[]
denied_tools: string[]
skills: string[]
retry:
  max_attempts: 2
  delay_ms: 3000
timeout_ms: 120000
idle_timeout_ms: 60000
always_run: false
```

字段说明：

- `agent`：底层 CodingAgent 中的 Agent 名称，例如 OpenCode 的 agent 名、Codex 插件暴露的 agent 名、OpenAgent 中的 team member 名。工作流只声明委派目标，不声明 provider。
- `command`：引用 `commands/<command_name>.md`。Command 是结构化提示词文档，用于沉淀某类工作方式，如分析代码、实现变更、生成测试、做安全评审。
- `prompt`：节点级用户个性化补充，追加在 command 提示词之后。它通常包含本次任务的具体输入、特殊偏好或节点上游输出引用。

### 8.3 Command 文档设计

Command 文件位于：

```text
.oh-my-agent/commands/<command_name>.md
```

Command 是结构化提示词文档，不是 shell 命令。它描述某类工作应该如何做，可以被多个工作流节点复用。

示例：

```markdown
# review-code

## Role

你是一个严格的软件代码评审 Agent。

## Goal

从正确性、边界条件、并发、错误处理和测试缺口角度审查代码。

## Instructions

- 优先指出会导致真实行为错误的问题。
- 每个问题都要给出文件、位置、影响和修复建议。
- 不要只输出风格建议。
- 如果证据不足，标记为开放问题。

## Output

按 P0/P1/P2/P3 排序输出 findings。
```

### 8.4 Agent 节点提示词组合顺序

Agent 节点执行时，Runtime 不覆盖底层 Agent 的原生提示词，而是在委派时追加工作流上下文。最终提示词顺序固定为：

```text
1. Agent 原生提示词
2. 工作目标说明和委派背景提示词
3. 工作文件使用说明
4. 状态汇报提示词
5. command 提示词，即 commands/<command_name>.md
6. node.prompt 用户个性提示词
```

其中第 1 部分由底层 CodingAgent 或插件维护，工作流引擎不可修改；第 2 到第 4 部分由 Runtime 根据 workflow、node、params、上游输出和 session 状态生成；第 5 部分由 CommandLoader 读取；第 6 部分来自 workflow YAML。

示例组合：

```text
<agent_native_prompt>
由 OpenCode/Codex/OpenAgent 内部 Agent 决定，工作流引擎不改写。
</agent_native_prompt>

<delegation_context>
你正在执行 workflow: code-review。
当前节点: correctness_review。
上游节点 collect_context 已完成，输出可通过引用内容理解。
本节点目标: 从正确性和边界条件角度审查代码。
</delegation_context>

<working_files>
只读取和修改与 {{params.target}} 相关的文件。
如果需要扩大范围，先在状态汇报中说明原因。
</working_files>

<status_report>
执行过程中按阶段汇报：已读取上下文、已完成分析、发现风险、需要用户确认。
</status_report>

<command_prompt>
commands/review-code.md 的内容。
</command_prompt>

<node_prompt>
基于 $collect_context.output，从正确性和边界条件角度审查代码。
</node_prompt>
```

## 9. 主 Agent 入口流程

```mermaid
sequenceDiagram
  participant User
  participant Host as Host Plugin
  participant Index as WorkflowIndexLoader
  participant Main as Main Agent
  participant Matcher as WorkflowMatcher
  participant Creator as WorkflowCreationSkill
  participant Runtime as WorkflowRuntime

  User->>Host: 输入提示词
  Host->>Index: 读取并渲染 index.yaml
  Index-->>Host: workflow index prompt section
  Host->>Main: 注入 index + 用户提示词
  Main->>Matcher: 快速分析并匹配
  alt 单个匹配
    Matcher-->>Runtime: workflow name + task prompt
    Runtime-->>User: 执行结果
  else 多个匹配
    Matcher-->>User: 列出候选，让用户选择
  else 无匹配
    Main->>Creator: 调用 workflow 创建 skill
    Creator-->>Host: 写入 <workflow_name>_tmp.yaml
    Host-->>User: 说明已创建临时工作流，可执行或保存
  end
```

## 10. 工作流匹配策略

### 10.1 匹配信号

优先级从高到低：

1. 用户显式命令，如 `/runWorkflow code-review`。
2. 用户显式提到 workflow 名称。
3. `index.yaml` 中的 slash command trigger。
4. `index.yaml` 中的 phrases trigger。
5. tags 和用户需求的关键词匹配。
6. description、when_to_use、when_not_to_use 的语义匹配。
7. 最近 session 上下文，如刚刚创建的临时工作流。

### 10.2 匹配结果

```ts
type MatchResult =
  | { kind: 'none'; analysis: QuickAnalysis }
  | { kind: 'single'; workflow: WorkflowIndexItem; confidence: number; reason: string }
  | { kind: 'multiple'; candidates: WorkflowCandidate[]; question: string };
```

### 10.3 多匹配处理

当多个 workflow 分数接近，或多个 workflow 均满足显式触发条件，主 Agent 必须询问用户：

```text
我找到了多个可用工作流，请选择一个：

1. code-review：审查当前代码或 diff，输出问题清单
2. bugfix：定位并修复一个明确 bug
3. migration：执行跨文件迁移并反复跑测试

请回复编号或工作流名称。
```

禁止在歧义场景下自动选择第一个。

### 10.4 无匹配处理

无匹配时，主 Agent 不直接自由发挥长流程，而是调用 `workflow-creator` skill：

```text
No existing workflow matched. Create a temporary workflow for this task.
Requirements:
- write to .oh-my-agent/workflows/tmp/<workflow_name>_tmp.yaml
- do not update index.yaml
- infer workflow_name from task intent
- choose available agent names from the host CodingAgent adapter
- use command fields when reusable commands exist under commands/
- include validation and review nodes when the task mutates code
```

## 11. 临时工作流创建

### 11.1 临时文件命名

标准命名：

```text
<workflow_name>_tmp.yaml
```

实现建议：

- `workflow_name` 使用 kebab-case。
- 若名称冲突，追加短 session id，如 `bugfix-auth_tmp_abc123.yaml`。
- 文件内容必须包含 `metadata.indexable: false`。
- 文件内容必须包含 `metadata.tmp: true` 和 `metadata.session_id`。

### 11.2 临时工作流示例

```yaml
version: 1
name: refactor-auth-flow
description: "临时工作流：重构认证流程并验证测试。"

metadata:
  tmp: true
  indexable: false
  session_id: "session-abc123"
  created_from_prompt: "重构认证流程，保留兼容性并补充测试"
  created_at: "2026-06-04T00:00:00Z"

nodes:
  - id: analyze
    type: agent
    agent: analyst
    command: analyze-code
    prompt: |
      分析认证流程涉及的模块、接口、数据结构和测试。
    context: fresh

  - id: plan
    type: agent
    agent: architect
    command: design-change
    depends_on: [analyze]
    prompt: |
      基于 $analyze.output，提出最小安全重构方案。

  - id: implement
    type: agent
    agent: implementer
    command: implement-change
    depends_on: [plan]
    prompt: |
      按 $plan.output 实施重构。保持改动范围最小。

  - id: verify
    type: agent
    agent: tester
    command: verify-change
    depends_on: [implement]
    prompt: |
      运行相关测试并检查回归风险。
```

### 11.3 临时工作流生命周期

```mermaid
stateDiagram-v2
  [*] --> CreatedTmp
  CreatedTmp --> Running
  Running --> Completed
  Running --> Failed
  Failed --> Running: resume / rerun
  Completed --> Saved: /saveWorkflow
  Failed --> Saved: /saveWorkflow after optimization
  CreatedTmp --> Discarded: cleanup
  Completed --> Discarded: no save before expiry
  Saved --> [*]
  Discarded --> [*]
```

## 12. `/saveWorkflow` 保存流程

### 12.1 触发条件

触发保存流程的输入：

- 用户发送 `/saveWorkflow`。
- 用户说“保存这个工作流”“把刚才的流程固化”“以后复用这个流程”“归档为正式 workflow”等明确意愿。
- 插件 UI 调用 `saveWorkflow` command。

### 12.2 候选选择

如果当前 session 只有一个临时工作流，直接进入保存优化。

如果存在多个临时工作流，主 Agent 必须列出：

```text
当前 session 有多个临时工作流，请选择要保存的一个：

1. refactor-auth-flow_tmp.yaml
   来源：重构认证流程
   最近运行：completed

2. review-permission-model_tmp.yaml
   来源：评审权限模型
   最近运行：failed

请回复编号或文件名。
```

### 12.3 优化保存

保存时读取：

- 临时工作流 YAML。
- 当前 session 用户原始需求。
- 运行事件 `events.jsonl`。
- Agent 输出摘要。
- 失败节点和重试记录。
- 用户在 approval 或对话中的反馈。
- 最终成功路径。

优化动作：

- 删除只适合一次性任务的路径、文件名和硬编码上下文。
- 补充 `description`、`triggers`、`when_to_use`、`when_not_to_use`。
- 将具体输入抽象为 `params`。
- 根据运行失败情况补充 retry、validation、review 或 approval 节点。
- 根据实际执行效果调整 `agent` 和 `command` 选择。
- 将临时 metadata 改为正式 metadata。
- 生成正式 `<workflow_name>.yaml`。
- 原子更新 `index.yaml`。

### 12.4 保存后的文件变化

保存前：

```text
.oh-my-agent/workflows/tmp/refactor-auth-flow_tmp.yaml
```

保存后：

```text
.oh-my-agent/workflows/refactor-auth-flow.yaml
.oh-my-agent/workflows/index.yaml
.oh-my-agent/workflows/tmp/refactor-auth-flow_tmp.yaml  # 可保留为历史，也可标记 archived
```

建议默认将临时文件移动到：

```text
.oh-my-agent/workflows/tmp/archived/refactor-auth-flow_tmp.yaml
```

避免下次 `/saveWorkflow` 重复候选。

## 13. AgentProvider Adapter 设计

AgentProvider Adapter 是工作流引擎与宿主 CodingAgent 之间的边界。它不要求 workflow node 声明 provider，也不要求核心引擎理解 OpenCode、Codex 或 OpenAgent 的内部能力。核心引擎只把“委派给哪个 Agent、追加哪些提示词、需要哪些工具限制和输出约束”交给适配器。

核心引擎定义统一端口：

```ts
export interface AgentProviderPort {
  id: string;
  displayName: string;
  capabilities: AgentProviderCapabilities;

  listAgents(input: ListAgentsInput): Promise<AgentDescriptor[]>;

  resolveAgent(input: ResolveAgentInput): Promise<ResolvedAgent>;

  startSession(input: StartSessionInput): Promise<AgentSessionRef>;

  send(input: AgentSendInput): AsyncIterable<AgentMessageChunk>;

  resume?(session: AgentSessionRef): Promise<AgentSessionRef>;

  stop?(session: AgentSessionRef): Promise<void>;
}

export interface AgentProviderCapabilities {
  sessionResume: boolean;
  mcp: boolean;
  skills: boolean;
  namedAgents: boolean;
  toolRestrictions: boolean;
  structuredOutput: boolean;
  envInjection: boolean;
  costControl: boolean;
  sandbox: boolean;
}
```

### 13.1 OpenCode Adapter

适合多智能体节点和插件化工具链。OpenCode Adapter 负责把 workflow node 的 `agent` 名称解析为 OpenCode 配置中的 agent，而不是让 workflow node 直接声明 OpenCode 实现。

能力预期：

- `sessionResume: true`
- `mcp: true`
- `skills: true`
- `namedAgents: true`
- `toolRestrictions: true`
- `structuredOutput: true`
- `envInjection: true`

适配策略：

- 将 workflow node 中的 `agent` 映射到 OpenCode agent 配置。
- 使用 node id 构造隔离 session 目录。
- 多 Agent 节点可以由 OpenCode 内部 agent runner 承接。
- tool restrictions 映射到 OpenCode 权限模型。

### 13.2 Codex Adapter

适合代码修改、结构化输出、MCP 工具和会话恢复。Codex Adapter 可以暴露一个或多个逻辑 Agent 名称，例如 `implementer`、`reviewer`、`tester`，这些名称由 oh-my-codex 插件映射到 Codex session 的不同提示词预设或配置。

能力预期：

- `sessionResume: true`
- `mcp: true`
- `structuredOutput: true`
- `envInjection: true`
- `skills: false`
- `namedAgents: true` 或 `false`，取决于 oh-my-codex 插件是否提供逻辑 Agent 映射
- `toolRestrictions: false`

适配策略：

- `agent` 节点通过 Codex session 执行。
- 当 `agent` 名称无法解析时，使用插件默认 Agent 或 fail-fast，取决于 workflow 的 `strict_capabilities`。
- 对多 Agent 需求，Runtime 在外层并行调度多个 agent 节点，而不是要求 Codex 自身支持 inline agents。
- 对 `skills`、tool restriction 等不支持字段给出 warning 或 fail-fast。

### 13.3 OpenAgent Adapter

作为通用适配器，用于 oh-my-openagent 或其他自定义多智能体框架。

能力由插件声明：

```ts
registerAgentProvider({
  id: 'openagent',
  displayName: 'Oh My OpenAgent',
  capabilities,
  factory: () => new OpenAgentProviderAdapter()
});
```

## 14. Plugin API

```ts
export interface WorkflowPlugin {
  id: string;
  name: string;
  version: string;

  register(ctx: WorkflowPluginContext): void | Promise<void>;
}

export interface WorkflowPluginContext {
  agentProviders: AgentProviderRegistry;
  skills: SkillRegistry;
  nodeExecutors: NodeExecutorRegistry;
  promptMiddlewares: PromptMiddlewareRegistry;
  commands: CommandRegistry;
  workflowPacks: WorkflowPackRegistry;
}
```

### 14.1 oh-my-opencode-slim

应注册：

- `opencode` AgentProvider Adapter。
- OpenCode agent materializer。
- OpenCode-specific tool restriction translator。
- 可选 workflow pack，如 review、refactor、test-generation。

### 14.2 oh-my-codex

应注册：

- `codex` AgentProvider Adapter。
- Codex MCP config translator。
- `/saveWorkflow` command handler。
- Codex-friendly workflow pack，通过 `agent` 名称委派给 oh-my-codex 暴露的逻辑 Agent。

### 14.3 oh-my-openagent

应注册：

- `openagent` AgentProvider Adapter。
- 多 Agent team executor。
- workflow-creator skill。
- workflow-optimizer skill。
- 可选的跨 AgentProvider routing policy。

## 15. DAG 执行设计

### 15.1 执行规则

- 所有节点组成有向无环图。
- 无依赖节点首先执行。
- 同一拓扑层节点并发执行。
- 节点完成后输出写入 `nodeOutputs[nodeId]`。
- 下游 prompt 可以引用 `$node_id.output`。
- `agent` 节点执行前先解析 `agent` 名称，再读取 `command` 对应的 Markdown 提示词，并按固定顺序合成最终委派提示词。
- `when` 条件在依赖完成后求值。
- `trigger_rule` 决定依赖有失败或跳过时是否继续。

### 15.2 Trigger Rules

| 规则 | 语义 |
| --- | --- |
| `all_success` | 所有依赖成功才运行 |
| `one_success` | 至少一个依赖成功即运行 |
| `none_failed_min_one_success` | 没有依赖失败，且至少一个成功 |
| `all_done` | 所有依赖进入终态后运行 |

### 15.3 运行状态

```ts
type WorkflowRunStatus =
  | 'pending'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

type WorkflowNodeStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'cancelled';
```

### 15.4 文件型运行存储

MVP 不引入数据库，使用文件存储：

```json
{
  "run_id": "20260604-abc123",
  "workflow_name": "code-review",
  "workflow_file": ".oh-my-agent/workflows/code-review.yaml",
  "status": "running",
  "session_id": "session-001",
  "user_prompt": "检查当前 diff",
  "started_at": "2026-06-04T00:00:00Z",
  "updated_at": "2026-06-04T00:01:00Z",
  "node_outputs": {
    "collect_context": "..."
  },
  "agent_sessions": {
    "collect_context": {
      "adapter_id": "opencode",
      "agent": "analyst",
      "session_id": "..."
    }
  }
}
```

事件写入 `events.jsonl`：

```json
{"type":"workflow_started","run_id":"20260604-abc123","workflow":"code-review","ts":"..."}
{"type":"node_started","run_id":"20260604-abc123","node_id":"collect_context","ts":"..."}
{"type":"node_completed","run_id":"20260604-abc123","node_id":"collect_context","duration_ms":12000,"ts":"..."}
```

详细 Agent 内容写入 `trace.jsonl`，避免污染主对话上下文。

## 16. Prompt 注入设计

注入内容应尽量紧凑：

```text
<workflow_index>
You have access to reusable workflows. Before executing complex work:
1. Quickly analyze the user request.
2. Match a workflow by command/name/triggers/use-cases.
3. If exactly one workflow matches, invoke it.
4. If multiple workflows match, ask the user to choose.
5. If no workflow matches, call workflow-creator to create <workflow_name>_tmp.yaml.
6. Temporary workflows are not indexed.
7. If user sends /saveWorkflow or asks to save, save the selected tmp workflow after optimizing it from session trace.

Available workflows:
- code-review: Review code or current diff. Triggers: code review, 检查改动. Not for direct implementation.
- bugfix: Investigate and fix a concrete bug. Triggers: fix bug, 修复问题.
</workflow_index>
```

插件可选择注入为：

- system prompt append。
- developer prompt section。
- OpenCode agent instruction。
- Codex session bootstrap message。

设计要求：索引注入只发生在主 Agent 层，工作流执行节点不重复注入完整索引，除非节点明确需要路由能力。

## 17. Workflow Creator Skill

### 17.1 输入

```ts
interface WorkflowDraftRequest {
  userPrompt: string;
  quickAnalysis: {
    taskType: string;
    target?: string;
    mutatesWorkspace: boolean;
    riskLevel: 'low' | 'medium' | 'high';
  };
  availableAgentProviders: AgentProviderInfo[];
  availableAgents: AgentDescriptor[];
  availablePlugins: PluginInfo[];
  workflowRoot: string;
  sessionId: string;
}
```

### 17.2 输出

```ts
interface WorkflowDraftResult {
  workflowName: string;
  tmpFile: string;
  summary: string;
  suggestedAction: 'run_now' | 'ask_before_run';
  warnings: string[];
}
```

### 17.3 创建原则

- 只生成解决当前任务所需的最小 workflow。
- 对 mutating 任务默认加入 verification 或 review 节点。
- 对高风险任务默认加入 approval 节点。
- 优先使用当前宿主 AgentProvider Adapter 提供的默认 Agent；当需要更细分职责时，从 `availableAgents` 中选择最贴近任务的 Agent 名称。
- 不加入 `index.yaml`。
- 不覆盖已有正式工作流。

## 18. Workflow Optimizer

Workflow Optimizer 用于 `/saveWorkflow` 阶段。

优化依据：

- 哪些节点实际成功。
- 哪些节点失败或被跳过。
- 用户是否手动纠正 Agent。
- 哪些 prompt 过窄或硬编码。
- 哪些 Agent 和 command 组合表现更好。
- 哪些校验步骤真正有效。

优化输出：

- 正式 YAML。
- index item。
- changelog 摘要。
- 保存前 diff 摘要。

示例 index item 自动生成：

```yaml
- name: refactor-auth-flow
  file: refactor-auth-flow.yaml
  description: "重构认证流程，并通过测试和代码评审验证兼容性。"
  tags: [refactor, auth, test]
  triggers:
    phrases:
      - "重构认证流程"
      - "refactor auth"
      - "认证模块重构"
  when_to_use:
    - "用户要求调整认证流程、登录流程或权限校验结构"
  when_not_to_use:
    - "用户只是询问认证代码含义"
    - "用户只要求修复一个非常局部的登录 bug"
  agent_preferences: [architect, implementer, tester]
  safety:
    requires_approval: true
    mutates_workspace: true
```

## 19. 安全与权限

### 19.1 关键原则

- 工作流核心只负责编排，不直接授予无限工具权限。
- AgentProvider Adapter 必须声明 capabilities。
- 节点必须可以限制工具。
- 高风险节点可以要求 approval。
- 脚本和 shell 节点默认关闭，或需要用户配置启用。
- 临时工作流默认低信任，不自动加入索引。

### 19.2 风险控制

- `strict_capabilities: true` 时，节点声明适配器不支持的能力直接失败。
- `mutates_workspace: true` 的 workflow 默认需要工作区隔离或显式确认。
- `shell` 和 `script` 节点需配置 allowlist。
- 每个 workflow 设置 `max_concurrency` 和 `max_nodes`。
- 每个节点设置 timeout 和 retry 上限。
- 工作流创建 skill 不能修改 `index.yaml`。
- `/saveWorkflow` 更新 `index.yaml` 必须原子写入，先写临时文件再 rename。

## 20. 可观测性

### 20.1 事件类型

```ts
type WorkflowEventType =
  | 'workflow_started'
  | 'workflow_completed'
  | 'workflow_failed'
  | 'workflow_cancelled'
  | 'node_started'
  | 'node_completed'
  | 'node_failed'
  | 'node_skipped'
  | 'approval_requested'
  | 'approval_received'
  | 'workflow_artifact'
  | 'workflow_saved';
```

### 20.2 用户可见状态

主 Agent 可以回答：

- 当前有哪些 workflow 正在运行。
- 某个 run 卡在哪个节点。
- 哪些节点失败。
- 是否存在可保存的临时 workflow。
- 上次运行是否可以恢复。

## 21. 实现里程碑

### 21.1 MVP

- `index.yaml` 读取和 prompt 注入。
- 工作流匹配：命令、名称、trigger phrase、简单语义打分。
- `commands/<command_name>.md` 读取和 Agent 节点提示词拼接。
- 无匹配调用 workflow-creator skill。
- 临时 workflow 写入 `tmp/`。
- `/saveWorkflow` 单临时 workflow 保存。
- YAML DAG 执行：`agent`、`approval`、`script` 三类节点。
- OpenCode 和 Codex AgentProvider Adapter。
- JSONL 事件和 trace。

### 21.2 第二阶段

- 多临时 workflow 选择保存。
- Workflow Optimizer 基于 session trace 优化正式 workflow。
- 并行 DAG、`when`、`trigger_rule`、retry、timeout。
- AgentProvider capability warning/fail-fast。
- 插件 workflow pack 发现。
- Node output 引用和结构化输出。

### 21.3 第三阶段

- loop 节点。
- workflow 嵌套调用。
- 运行恢复。
- 运行成本统计。
- 跨项目/用户级 workflow root。
- 可选 Web/CLI 状态视图。

## 22. 测试策略

### 22.1 单元测试

- index schema 校验。
- workflow schema 校验。
- command 名称校验和 `commands/<command_name>.md` 读取。
- Agent 节点提示词组合顺序校验。
- DAG cycle 检测。
- node output substitution。
- trigger rule 语义。
- WorkflowMatcher 多匹配和无匹配。
- `/saveWorkflow` 候选选择。
- index 原子更新。

### 22.2 集成测试

- OpenCode adapter 执行 agent node。
- Codex adapter 执行 agent node。
- AgentProvider capability 不兼容时 warning/fail-fast。
- 临时 workflow 创建后不进入 index。
- 保存临时 workflow 后进入 index。
- 多节点并行执行和结果合并。

### 22.3 回归测试

- 同名 workflow 覆盖优先级。
- 多临时 workflow 选择。
- 用户取消保存。
- workflow optimizer 不丢失 params。
- 工作流执行失败后仍可保存为改进版。

## 23. 关键取舍

### 23.1 YAML 优先，而不是脚本优先

YAML 更适合作为跨 OpenCode、Codex、OpenAgent 的中立契约。脚本节点可作为扩展，但不作为唯一工作流表达。

### 23.2 主 Agent 负责路由，但运行时负责执行

主 Agent 只做快速分析、匹配、询问和触发，不把所有中间结果放进主上下文。运行时持有 DAG、状态、事件和 trace。

### 23.3 临时工作流默认不可信

临时工作流由 Agent 动态生成，可能过拟合当前任务。只有用户明确保存时，才基于真实执行情况优化并进入 index。

### 23.4 AgentProvider 能力差异显式化

OpenCode、Codex、OpenAgent 不应被强行抽象成完全相同能力。统一的是端口和事件，不统一的是底层能力。

## 24. 参考资料

- Claude Blog, Introducing dynamic workflows in Claude Code: https://claude.com/blog/introducing-dynamic-workflows-in-claude-code
- Claude Code Docs, Orchestrate subagents at scale with dynamic workflows: https://code.claude.com/docs/en/workflows
- Archon workflow schema: `docs/examples/Archon/packages/workflows/src/schemas/workflow.ts`
- Archon DAG node schema: `docs/examples/Archon/packages/workflows/src/schemas/dag-node.ts`
- Archon DAG executor: `docs/examples/Archon/packages/workflows/src/dag-executor.ts`
- Archon workflow discovery: `docs/examples/Archon/packages/workflows/src/workflow-discovery.ts`
- Archon workflow router: `docs/examples/Archon/packages/workflows/src/router.ts`
- Archon provider contract: `docs/examples/Archon/packages/providers/src/types.ts`
- Archon provider registry: `docs/examples/Archon/packages/providers/src/registry.ts`
- Archon Codex capabilities: `docs/examples/Archon/packages/providers/src/codex/capabilities.ts`
- Archon OpenCode capabilities: `docs/examples/Archon/packages/providers/src/community/opencode/capabilities.ts`
