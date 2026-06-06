# oh-my-opennewma

> ModelIDE plugin for OpenCode — opinionated training-platform agent configuration

## Install

```bash
# Install oh-my-opennewma CLI
bun install -g oh-my-opennewma

# Or add to a project
bun add oh-my-opennewma
```

## Quick Start

### 1. Install the plugin

```bash
oh-my-opennewma install
```

This generates configuration files in `~/.config/opencode/`.

### 2. Configure

Edit `~/.config/opencode/oh-my-opennewma.json`:

```json
{
  "$schema": "https://unpkg.com/oh-my-opennewma/schema.json",
  "language": "zh-CN",
  "agents": {
    "orchestrator": {
      "model": "openai/gpt-4",
      "temperature": 0.7
    }
  }
}
```

### 3. Verify

```bash
oh-my-opennewma doctor
```

The doctor checks:
- ✓ Configuration file validity
- ✓ JSON format correctness
- ✓ Codegraph availability (for codemap tool)
- ⚠ Legacy omo-slim config migration hints

### 4. Start OpenCode

The plugin auto-registers on OpenCode startup. Available agents:

| Agent ID      | zh-CN Name    | en Name      |
|---------------|---------------|--------------|
| orchestrator  | 协调者         | Orchestrator |
| explorer      | 探索者         | Explorer     |
| oracle        | 架构顾问       | Oracle       |
| council       | 议会          | Council      |
| librarian     | 图书管理员     | Librarian    |
| designer      | 设计师        | Designer     |
| fixer         | 修复者        | Fixer        |
| observer      | 观察者        | Observer     |

Language is auto-loaded based on `oh-my-opennewma.json` → `language` field (default: `"zh-CN"`).

## Configuration

### Plugin Config Schema

```jsonc
{
  "language": "zh-CN",       // "zh-CN" | "en"
  "codegraph": {              // Codegraph dependency settings
    "required": true          // Block startup if unavailable
  },
  "runTracking": {            // Run tracking settings
    "enabled": true,          // Enable run tracking
    "dir": null               // Override run tracking dir (null = default .oh-my-opennewma/runs/)
  },
  "agents": {                 // Per-agent overrides
    "orchestrator": {
      "model": "openai/gpt-4",
      "temperature": 0.7
    }
  }
}
```

## Migration from omo-slim

oh-my-opennewma is a **fork** of `oh-my-opencode-slim`. Differences:

| Feature | omo-slim | oh-my-opennewma |
|---------|----------|-----------------|
| Config file | `oh-my-opencode-slim.json` | `oh-my-opennewma.json` |
| Legacy config loading | — | Not supported |
| Agent language | English only | Bilingual (zh-CN/en) |
| Codemap tool | ✓ built-in | ✗ removed (use codegraph CLI) |
| Run tracking | ✗ | ✓ `.oh-my-opennewma/runs/` |
| TUI sidebar | Full | Minimal (MVP) |

Running `oh-my-opennewma doctor` will detect legacy `omo-slim` configs and show a migration hint.

## Commands

```bash
oh-my-opennewma install              # Generate configuration
oh-my-opennewma doctor               # Diagnose configuration (human-readable)
oh-my-opennewma doctor --json        # Diagnose configuration (JSON output)
oh-my-opennewma --help               # Show help
```

## Requirements

- [Bun](https://bun.sh) ≥ 1.1
- [OpenCode](https://github.com/opencode-ai/opencode)
- [codegraph](https://github.com/opencode-ai/codegraph) (recommended)
- tmux (optional, for multiplexer support in Phase 2+)

## License

MIT
