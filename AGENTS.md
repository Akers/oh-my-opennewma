# AGENTS.md

## Brand

This repository is **oh-my-opennewma**, the ModelIDE plugin for the OpenCode agent platform.

- **Package**: `oh-my-opennewma`
- **Binary**: `oh-my-opennewma`
- **Namespace**: ModelIDE training platform agent configuration
- **Root config**: `oh-my-opennewma.json` / `oh-my-opennewma.jsonc`

## Conventions

### Language
- All source code is TypeScript 5.x with `strict` mode
- Target: `ESNext` with `bundler` module resolution
- Runtime: **Bun** (required)

### Code Style
- Formatter: **Biome** (see `biome.json`)
- Indentation: 2 spaces
- Line width: 80 chars
- Quotes: single
- No semicolons in Biome config (not enforced on source code)

### Module Structure
```
src/
├── agents/         # Agent locale definitions (zh-CN/en)
│   ├── types.ts
│   ├── loader.ts
│   └── locales/
├── cli/            # CLI entry + configuration management
│   ├── index.ts
│   ├── paths.ts
│   ├── config-io.ts
│   ├── config-manager.ts
│   ├── system.ts
│   ├── providers.ts
│   ├── doctor.ts
│   ├── legacy-detect.ts
│   └── types.ts
├── codegraph/      # Codegraph dependency check
│   └── check.ts
├── config/         # Schema and validation
│   ├── schema.ts
│   └── validation.ts
├── tracking/       # Run tracking system
│   ├── types.ts
│   ├── writer.ts
│   ├── safe-writer.ts
│   └── lifecycle.ts
├── tools/          # Agent tools (codemap removed)
│   └── index.ts
├── utils/          # Cross-runtime utilities
│   └── compat.ts
├── index.ts        # Plugin entry
├── tui.ts          # TUI entry
└── tui-state.ts    # TUI state management
```

### Commands
```bash
bun run typecheck       # TypeScript compilation check
bun run test            # Run all tests
bun run lint            # Biome lint check
bun run build           # Bundle CLI + plugin
bun run build:cli       # Bundle CLI only
bun run build:plugin    # Bundle plugin only
bun run generate-schema # Generate JSON schema
```

### Testing
- Test runner: `bun test`
- Test files: `tests/**/*.test.ts`
- Pattern: TDD — write failing test, write implementation, verify passes
- Use `bun:test` module (describe, test, expect)

### Git
- Commit style: `type: description`
- Types: `feat`, `fix`, `docs`, `chore`, `test`, `refactor`
- Keep commits small and focused (one logical change per commit)
