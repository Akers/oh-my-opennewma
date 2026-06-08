# Configuration Reference

oh-my-opennewma 使用 JSON 配置文件管理插件行为。

## Config File Location

配置文件路径解析顺序（高优先级在前）：

| Priority | Path |
|----------|------|
| 1 | `$OPENCODE_CONFIG_DIR/oh-my-opennewma.json` |
| 2 | `$XDG_CONFIG_HOME/opencode/oh-my-opennewma.json` |
| 3 | `~/.config/opencode/oh-my-opennewma.json` |

同时支持 `.jsonc` 后缀（带注释的 JSON）。

## Minimal Configuration

```json
{
  "$schema": "https://unpkg.com/oh-my-opennewma@latest/oh-my-opennewma.schema.json",
  "language": "zh-CN"
}
```

`$schema` 字段启用 IDE 自动补全和校验。

## Full Schema

```jsonc
{
  "$schema": "https://unpkg.com/oh-my-opennewma@latest/oh-my-opennewma.schema.json",

  // Interface language
  // Affects Agent display names, descriptions, and CLI output
  "language": "zh-CN",       // "zh-CN" (default) | "en"

  // Codegraph integration
  "codegraph": {
    "enabled": true,         // Enable codegraph for code indexing
    "path": "/usr/local/bin/codegraph"  // Custom binary path (optional)
  },

  // Run tracking
  "runTracking": {
    "enabled": true,         // Enable JSONL run tracking
    "dir": "/custom/path"    // Custom tracking directory (optional)
    // Default: <project>/.oh-my-opennewma/runs/
  }
}
```

## Field Reference

### `language`

- **Type**: `"zh-CN"` | `"en"`
- **Default**: `"zh-CN"`
- **Description**: 控制 Agent 显示名称和描述的语言。插件加载时生效，不支持热切换。

### `codegraph`

- **Type**: object
- **Default**: `{ "enabled": true }`

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `enabled` | boolean | `true` | 启用 codegraph 集成 |
| `path` | string? | `null` | codegraph 二进制文件的自定义路径 |

codegraph 提供代码索引能力，用于替代内置的 codemap 工具。如果 codegraph 不可用，`doctor` 命令会发出警告。

### `runTracking`

- **Type**: object
- **Default**: `{ "enabled": true }`

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `enabled` | boolean | `true` | 启用运行追踪 |
| `dir` | string? | `null` | 自定义追踪目录 |

运行追踪将每次 Agent 调用的生命周期事件记录为 JSONL 格式：

```
<project>/.oh-my-opennewma/runs/
├── run-2026-06-07T10-30-00.jsonl
├── run-2026-06-07T14-15-00.jsonl
└── ...
```

每条记录包含：
- `type`: 事件类型（`workflow_started` / `node_completed` / `workflow_failed` 等）
- `timestamp`: ISO 8601 时间戳
- `runId`: 唯一运行标识
- `workflow`: 工作流名称
- `payload`: 事件负载数据

## Model Presets

oh-my-opennewma 内置 5 套模型预设，通过 CLI `install` 命令选择：

### OpenAI

```json
{
  "orchestrator": { "model": "openai/gpt-5.5" },
  "oracle":       { "model": "openai/gpt-5.5", "variant": "high" },
  "librarian":    { "model": "openai/gpt-5.4-mini", "variant": "low" },
  "explorer":     { "model": "openai/gpt-5.4-mini", "variant": "low" },
  "designer":     { "model": "openai/gpt-5.4-mini", "variant": "medium" },
  "fixer":        { "model": "openai/gpt-5.4-mini", "variant": "low" }
}
```

### Kimi

```json
{
  "orchestrator": { "model": "kimi-for-coding/k2p5" },
  "oracle":       { "model": "kimi-for-coding/k2p5", "variant": "high" },
  "librarian":    { "model": "kimi-for-coding/k2p5", "variant": "low" },
  "explorer":     { "model": "kimi-for-coding/k2p5", "variant": "low" },
  "designer":     { "model": "kimi-for-coding/k2p5", "variant": "medium" },
  "fixer":        { "model": "kimi-for-coding/k2p5", "variant": "low" }
}
```

### GitHub Copilot

```json
{
  "orchestrator": { "model": "github-copilot/claude-opus-4.6" },
  "oracle":       { "model": "github-copilot/claude-opus-4.6", "variant": "high" },
  "librarian":    { "model": "github-copilot/grok-code-fast-1", "variant": "low" },
  "explorer":     { "model": "github-copilot/grok-code-fast-1", "variant": "low" },
  "designer":     { "model": "github-copilot/gemini-3.1-pro-preview", "variant": "medium" },
  "fixer":        { "model": "github-copilot/claude-sonnet-4.6", "variant": "low" }
}
```

### ZAI-Plan

```json
{
  "orchestrator": { "model": "zai-coding-plan/glm-5" },
  "oracle":       { "model": "zai-coding-plan/glm-5", "variant": "high" },
  "librarian":    { "model": "zai-coding-plan/glm-5", "variant": "low" },
  "explorer":     { "model": "zai-coding-plan/glm-5", "variant": "low" },
  "designer":     { "model": "zai-coding-plan/glm-5", "variant": "medium" },
  "fixer":        { "model": "zai-coding-plan/glm-5", "variant": "low" }
}
```

### OpenCode-Go

```json
{
  "orchestrator": { "model": "opencode-go/glm-5.1" },
  "oracle":       { "model": "opencode-go/deepseek-v4-pro", "variant": "max" },
  "council":      { "model": "opencode-go/deepseek-v4-pro", "variant": "high" },
  "librarian":    { "model": "opencode-go/minimax-m2.7" },
  "explorer":     { "model": "opencode-go/minimax-m2.7" },
  "designer":     { "model": "opencode-go/kimi-k2.6", "variant": "medium" },
  "fixer":        { "model": "opencode-go/deepseek-v4-flash", "variant": "high" },
  "observer":     { "model": "opencode-go/kimi-k2.6" }
}
```

## Agent Configuration

每个 Agent 支持以下配置字段：

| Field | Type | Description |
|-------|------|-------------|
| `model` | string | 模型标识（如 `"openai/gpt-5.5"`） |
| `variant` | string? | 推理强度变体（`low` / `medium` / `high` / `max`） |
| `temperature` | number? | 生成温度 |

## Environment Variables

| Variable | Description |
|----------|-------------|
| `OPENCODE_CONFIG_DIR` | 自定义 OpenCode 配置目录（覆盖默认路径） |
| `XDG_CONFIG_HOME` | XDG 配置根目录（默认 `~/.config`） |

## Migration from omo-slim

如果你之前使用 `oh-my-opencode-slim`，迁移步骤：

1. 运行 `oh-my-opennewma doctor` 检测遗留配置
2. 将 `oh-my-opencode-slim.json` 的内容迁移到 `oh-my-opennewma.json`
3. 添加 `"language": "zh-CN"` 字段
4. 删除旧的 `oh-my-opencode-slim.json`

主要配置差异：
- 配置文件名：`oh-my-opencode-slim.json` → `oh-my-opennewma.json`
- 新增 `language` 字段
- 新增 `codegraph` 配置段
- 新增 `runTracking` 配置段
- codemap 配置不再需要（改用 codegraph）
