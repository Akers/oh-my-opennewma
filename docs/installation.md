# Installation Guide

## Prerequisites

| Dependency | Version | Required | Description |
|-----------|---------|----------|-------------|
| [Bun](https://bun.sh) | >= 1.1 | Yes | JavaScript runtime |
| [OpenCode](https://github.com/opencode-ai/opencode) | latest | Yes | Agent platform |
| [codegraph](https://github.com/opencode-ai/codegraph) | latest | Recommended | Code indexing |
| tmux | any | Optional | Multiplexer support (Phase 2+) |

## Install Bun

```bash
# macOS / Linux
curl -fsSL https://bun.sh/install | bash

# Verify
bun --version
```

## Install OpenCode

```bash
# Follow instructions at https://github.com/opencode-ai/opencode
```

## Install oh-my-opennewma

### Option A: Global Install (Recommended)

```bash
bun install -g oh-my-opennewma
```

### Option B: Project-level

```bash
bun add oh-my-opennewma
```

## Initial Setup

### 1. Generate Configuration

```bash
oh-my-opennewma install
```

This creates `~/.config/opencode/oh-my-opennewma.json` with default settings.

### 2. Edit Configuration

```bash
# Use your preferred editor
vim ~/.config/opencode/oh-my-opennewma.json
```

Minimal configuration:

```json
{
  "$schema": "https://unpkg.com/oh-my-opennewma@latest/oh-my-opennewma.schema.json",
  "language": "zh-CN"
}
```

### 3. Verify Installation

```bash
oh-my-opennewma doctor
```

Expected output:

```
Project: /home/user/my-project

[user] /home/user/.config/opencode/opencode.json ✓
[lite] /home/user/.config/opencode/oh-my-opennewma.json ✓

codegraph: available at /usr/local/bin/codegraph
```

### 4. Start OpenCode

oh-my-opennewma 作为 OpenCode 插件自动注册。直接启动 OpenCode 即可使用：

```bash
opencode
```

Available agents will appear with their localized display names.

## Install codegraph (Recommended)

codegraph 提供代码索引能力，用于替代内置的 codemap 工具。

```bash
# Follow instructions at https://github.com/opencode-ai/codegraph
```

安装后运行 `oh-my-opennewma doctor` 确认可用。

## Verify Everything Works

```bash
# Full diagnostics
oh-my-opennewma doctor

# JSON output for scripting
oh-my-opennewma doctor --json
```

Doctor checks:
1. Configuration file validity (JSON format)
2. OpenCode config file exists
3. codegraph availability
4. Legacy omo-slim config detection

## Troubleshooting

### "No config file found"

Run `oh-my-opennewma install` to generate the configuration file.

### "codegraph: not found"

Install codegraph or disable it in config:

```json
{
  "codegraph": {
    "enabled": false
  }
}
```

### "Legacy omo-slim config found"

你之前使用了 oh-my-opencode-slim。迁移步骤：

1. 将旧配置内容复制到 `oh-my-opennewma.json`
2. 添加 `"language": "zh-CN"` 字段
3. 删除旧的 `oh-my-opencode-slim.json`

详见 [Configuration Reference](./configuration.md#migration-from-omo-slim)。

### "Invalid JSON"

检查配置文件是否有语法错误。可以使用 JSONC 格式（`.jsonc` 后缀）来添加注释。

## Upgrading

```bash
# Global
bun upgrade -g oh-my-opennewma

# Project-level
bun update oh-my-opennewma
```

升级后建议运行 `oh-my-opennewma doctor` 检查兼容性。

## Building from Source

```bash
# Clone
git clone <repo-url>
cd oh-my-opennewma

# Install dependencies
bun install

# Build
bun run build

# Run tests
bun run test

# Type check
bun run typecheck

# Lint
bun run lint
```

### Development Scripts

| Command | Description |
|---------|-------------|
| `bun run build` | Bundle CLI + plugin |
| `bun run build:cli` | Bundle CLI only |
| `bun run build:plugin` | Bundle plugin only |
| `bun run test` | Run all tests |
| `bun run typecheck` | TypeScript compilation check |
| `bun run lint` | Biome lint check |
| `bun run lint:fix` | Auto-fix lint issues |
| `bun run generate-schema` | Generate JSON schema |

### Running Locally

```bash
# CLI
bun run src/cli/index.ts doctor

# Build and test
bun run build && bun run test
```
