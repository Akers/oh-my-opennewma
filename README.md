<div align="center">

# oh-my-opennewma

**有中国特色的多 Agent 编排工具 — ModelIDE training platform agent plugin for [OpenCode](https://github.com/opencode-ai/opencode)**

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Bun](https://img.shields.io/badge/runtime-Bun-000?logo=bun)](https://bun.sh)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)](https://www.typescriptlang.org/)

*实事求是 · 抓主要矛盾 · 小步快跑*

</div>

---

## Philosophy

oh-my-opennewma 的设计思想源于中国工程管理传统，将"实事求是"的方法论注入多智能体编排的每一个环节：

| 原则 | 工程化含义 |
|------|-----------|
| **实事求是** | 以真实任务和验证结果驱动决策，不从框架或概念出发 |
| **抓主要矛盾** | 在复杂局面中识别关键瓶颈，集中优势资源突破 |
| **小步快跑** | 小范围实践、评估、复盘，形成持续学习闭环 |
| **本体论驱动** | 明确领域实体、关系和约束后再编码（DDD） |
| **从群众中来** | 从用户反馈和运行日志提炼需求，反哺系统改进 |

> 思想方法只有变成机制才会稳定生效——不停留在口号，而是落实为可执行的任务流、可观测的运行数据、可复现的评测集。

## Features

- **Bilingual Agent System** — 中英双语 Agent 定义，9 个内置 Agent（orchestrator / explorer / oracle / council / librarian / designer / fixer / observer / councillor）
- **YAML-First Workflow Engine** — DAG 工作流引擎，支持并发执行、审批门控、条件触发、重试与超时
- **Layered Discovery** — 分层工作流发现：bundled < user < project，项目级覆盖用户级
- **Prompt Composition** — 6 段固定顺序提示词组合，支持模板变量 `${{nodes.xxx.output}}`
- **Run Tracking** — JSONL 格式的运行追踪，记录每次 Agent 调用的生命周期事件
- **5 Model Presets** — OpenAI / Kimi / GitHub Copilot / ZAI-Plan / OpenCode-Go 开箱即用
- **Doctor Diagnostics** — 一键诊断配置、代码索引、遗留配置迁移

## Quick Start

### Prerequisites

- [Bun](https://bun.sh) >= 1.1
- [OpenCode](https://github.com/opencode-ai/opencode)
- [codegraph](https://github.com/opencode-ai/codegraph) (recommended)

### Install

```bash
# Install globally
bun install -g oh-my-opennewma

# Or add to a project
bun add oh-my-opennewma
```

### Setup

```bash
# 1. Generate configuration
oh-my-opennewma install

# 2. Verify installation
oh-my-opennewma doctor
```

`install` 会生成配置文件到 `~/.config/opencode/oh-my-opennewma.json`。

`doctor` 检查：
- Configuration file validity
- JSON format correctness
- Codegraph availability
- Legacy omo-slim config migration hints

### Configure

Edit `~/.config/opencode/oh-my-opennewma.json`：

```jsonc
{
  "$schema": "https://unpkg.com/oh-my-opennewma@latest/oh-my-opennewma.schema.json",
  "language": "zh-CN",
  "codegraph": {
    "enabled": true
  },
  "runTracking": {
    "enabled": true
  }
}
```

选择预设模型配置：

| Preset | 说明 |
|--------|------|
| `openai` | GPT-5.5 系列 |
| `kimi` | Kimi K2P5 系列 |
| `copilot` | GitHub Copilot 多模型混编 |
| `zai-plan` | GLM-5 系列 |
| `opencode-go` | DeepSeek + MiniMax + Kimi 混编 |

## Meet the Agents

oh-my-opennewma 内置 9 个 Agent，每个有独立的角色定位和推荐模型配置：

| Agent ID | 中文 | Role | Responsibility |
|----------|------|------|----------------|
| `orchestrator` | 编排器 | Main Controller | 任务分解、路由调度、子 Agent 协调 |
| `explorer` | 探索器 | Code Scout | 快速定位文件、符号和代码模式 |
| `oracle` | 技术顾问 | Strategic Advisor | 架构决策、复杂调试、代码评审 |
| `council` | 委员会 | Review Board | 多 Agent 并行评审，提升代码质量 |
| `councillor` | 评审员 | Reviewer | 独立分析代码并提供评审意见 |
| `librarian` | 文档助手 | Doc Researcher | 获取最新库文档和官方示例 |
| `designer` | UI 设计师 | Frontend Expert | 前端界面、响应式布局和视觉一致性 |
| `fixer` | 执行器 | Implementer | 高效完成代码编辑和测试编写 |
| `observer` | 观察器 | Monitor | 观察子 Agent 执行并生成增量报告 |

Language is auto-loaded based on `oh-my-opennewma.json` → `language` field (default: `"zh-CN"`).

## Workflow Engine

oh-my-opennewma 包含一个 YAML-first 的 DAG 工作流引擎，用于编排多步骤 Agent 任务。

### Discovery Layers

| Root | Path | Priority |
|------|------|----------|
| **Bundled** | Plugin defaults | Lowest |
| **User** | `~/.oh-my-agent/workflows/` | Medium |
| **Project** | `<project>/.oh-my-agent/workflows/` | Highest |

同名工作流：project 覆盖 user，user 覆盖 bundled。

### Workflow YAML

```yaml
version: 1
name: code-review
description: "Automated code review with approval gate"
max_concurrency: 4
timeout_ms: 300000

nodes:
  - id: analyze
    type: agent
    agent: explorer
    prompt: "Analyze the changed files and identify patterns"

  - id: review
    type: agent
    agent: oracle
    depends_on: [analyze]
    trigger_rule: all_success
    prompt: "Review findings: ${{nodes.analyze.output}}"

  - id: approve
    type: approval
    depends_on: [review]
    prompt: "Review the analysis and approve or reject"
```

### Node Types

| Type | Description |
|------|-------------|
| `agent` | 委派给 Agent 执行 |
| `approval` | 人工审批门控 |
| `script` | 脚本执行（MVP 阶段禁用） |
| `shell` | Shell 命令（临时工作流禁止） |
| `skill` | 调用内置 Skill |
| `loop` | 循环节点 |
| `router` | 条件路由 |
| `workflow_call` | 嵌套调用其他工作流 |

### Matching & Temporary Workflows

工作流匹配引擎通过 slash command、名称、短语和标签进行评分匹配。支持临时工作流（`tmp/` 目录，`_tmp.yaml` 后缀），经验证后可保存为正式工作流。

完整参考：[docs/workflows/WORKFLOW_REFERENCE.md](docs/workflows/WORKFLOW_REFERENCE.md)

## Configuration Reference

### Config File Location

```
~/.config/opencode/oh-my-opennewma.json
```

Resolution order:
1. `$OPENCODE_CONFIG_DIR/oh-my-opennewma.json`
2. `$XDG_CONFIG_HOME/opencode/oh-my-opennewma.json`
3. `~/.config/opencode/oh-my-opennewma.json`

### Schema

```jsonc
{
  // JSON Schema reference (enables IDE autocomplete)
  "$schema": "https://unpkg.com/oh-my-opennewma@latest/oh-my-opennewma.schema.json",

  // Language: "zh-CN" (default) | "en"
  "language": "zh-CN",

  // Codegraph settings
  "codegraph": {
    "enabled": true,       // Enable codegraph integration
    "path": null           // Custom codegraph binary path
  },

  // Run tracking settings
  "runTracking": {
    "enabled": true,       // Enable run tracking
    "dir": null            // Custom tracking dir (default: .oh-my-opennewma/runs/)
  }
}
```

### Run Tracking

运行追踪数据存储在项目目录下的 `.oh-my-opennewma/runs/` 中，以 JSONL 格式记录每次 Agent 调用的：
- 启动和完成时间
- 节点执行状态
- 工作流生命周期事件
- 审批请求和结果

## CLI Commands

```bash
oh-my-opennewma install              # Generate configuration files
oh-my-opennewma doctor               # Diagnose configuration (human-readable)
oh-my-opennewma doctor --json        # Diagnose configuration (JSON output)
oh-my-opennewma --help               # Show help
```

### Doctor Output Example

```
Project: /home/user/my-project

[user] /home/user/.config/opencode/opencode.json ✓
[lite] /home/user/.config/opencode/oh-my-opennewma.json ✓

⚠  Legacy omo-slim config found: /home/user/.config/opencode/oh-my-opencode-slim.json
   Size: 4096 bytes. Consider migrating to oh-my-opennewma.json.

codegraph: available at /usr/local/bin/codegraph
```

## Migration from omo-slim

oh-my-opennewma 是 [oh-my-opencode-slim](https://github.com/opencode-ai/oh-my-opencode-slim) (omo-slim) 的 fork，主要差异：

| Feature | omo-slim | oh-my-opennewma |
|---------|----------|-----------------|
| Config file | `oh-my-opencode-slim.json` | `oh-my-opennewma.json` |
| Agent language | English only | Bilingual (zh-CN / en) |
| Codemap tool | Built-in | Removed (use codegraph CLI) |
| Run tracking | None | JSONL in `.oh-my-opennewma/runs/` |
| Workflow engine | None | YAML-first DAG engine |
| Philosophy | General-purpose | Chinese engineering methodology |

运行 `oh-my-opennewma doctor` 可检测遗留 omo-slim 配置并显示迁移提示。

## Project Structure

```
src/
├── agents/          # Agent locale definitions (zh-CN / en)
│   ├── types.ts     # BUILTIN_AGENT_IDS, resolveAgentId()
│   ├── loader.ts    # Locale loader
│   └── locales/
├── cli/             # CLI entry + configuration management
│   ├── index.ts     # CLI entry point
│   ├── paths.ts     # Config dir resolution
│   ├── config-io.ts # JSON/JSONC read/write
│   ├── config-manager.ts
│   ├── system.ts
│   ├── providers.ts # Model preset mappings
│   ├── doctor.ts    # Diagnostic checks
│   ├── legacy-detect.ts
│   └── types.ts
├── codegraph/       # Codegraph integration
├── config/          # Zod schema + validation
├── tracking/        # Run tracking (JSONL)
├── workflow/        # Workflow runtime engine
│   ├── types.ts     # Shared types
│   ├── schema.ts    # Workflow YAML Zod validation
│   ├── index-schema.ts
│   ├── discovery.ts # Layered workflow discovery
│   ├── matcher.ts   # Workflow matching & scoring
│   ├── temporary.ts # Temporary workflow management
│   ├── dag.ts       # DAG execution engine
│   ├── runtime.ts   # Top-level orchestrator
│   ├── agent-adapter.ts
│   ├── prompt-composer.ts
│   ├── events.ts    # Event emission
│   └── save.ts      # Temporary → formal save
├── utils/           # Cross-runtime utilities
├── index.ts         # Plugin entry
├── tui.ts           # TUI entry
└── tui-state.ts     # TUI state management
```

## Roadmap

| Phase | Focus | Status |
|-------|-------|--------|
| **MVP** | Core plugin + CLI + Agent locales + Run tracking | Done |
| **Phase 2** | Workflow engine (DAG, discovery, matching) | Done |
| **Phase 3** | Observability (metrics, dashboards, reports) | Planned |
| **Phase 4** | Learning loop (daily review, skill extraction) | Planned |

## Development

```bash
# Install dependencies
bun install

# Development
bun run typecheck       # TypeScript compilation check
bun run test            # Run all tests (220 tests, 632 assertions)
bun run lint            # Biome lint check
bun run build           # Bundle CLI + plugin

# Generate JSON schema
bun run generate-schema
```

## Documentation

| Document | Description |
|----------|-------------|
| [Workflow Reference](docs/workflows/WORKFLOW_REFERENCE.md) | YAML 工作流完整参考 |
| [Workflow Examples](docs/workflows/examples/) | 示例工作流（code-review / bug-fix / parallel-analysis） |
| [Methodology](docs/methodology/) | 工程方法论文档 |
| [Designs](docs/designs/) | 架构设计文档 |

## Requirements

- [Bun](https://bun.sh) >= 1.1
- [OpenCode](https://github.com/opencode-ai/opencode)
- [codegraph](https://github.com/opencode-ai/codegraph) (recommended)
- tmux (optional, for multiplexer support in Phase 2+)

## License

MIT
