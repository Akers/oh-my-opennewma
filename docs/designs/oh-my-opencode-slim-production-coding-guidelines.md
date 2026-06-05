# oh-my-opencode-slim 生产级编码指引

## 1. 文档定位

本文档基于 `docs/examples/oh-my-opencode-slim` 的工程实践，给出后续编码落地时可直接执行的规范。它和 `docs/designs/oh-my-opencode-slim-production-design-guidelines.md` 配套使用：

- 设计指引用于决定需求落在哪个运行面、如何拆模块、如何验收。
- 本文档用于决定具体代码写在哪里、怎么写、怎么测、怎么同步文档和发布物。

核心要求：任何新增行为都必须能被类型、schema、测试、文档和验证命令共同支撑。

## 2. 技术栈和基础命令

示例项目使用：

- TypeScript ESM。
- Bun 构建和测试。
- Biome 格式化、lint、organize imports。
- Zod 做运行时配置 schema。
- `@opencode-ai/plugin` 和 `@opencode-ai/sdk` 做宿主集成。
- `@modelcontextprotocol/sdk` 做 MCP 相关集成。

常用命令：

| 命令 | 用途 |
|---|---|
| `bun run build` | 构建 plugin、CLI、复制 Divoom assets、生成声明和 schema。 |
| `bun run typecheck` | TypeScript 类型检查，不输出产物。 |
| `bun test` | 运行全部 Bun tests。 |
| `bun test -t "pattern"` | 按测试名称过滤运行。 |
| `bun run lint` | Biome lint。 |
| `bun run check:ci` | CI 模式 Biome 检查，不自动写入。 |
| `bun run check` | Biome 检查并自动修复格式/import。 |
| `bun run generate-schema` | 从 Zod schema 生成 JSON schema。 |
| `bun run verify:release` | 验证发布产物完整性。 |
| `bun run verify:host-smoke` | 验证 OpenCode host 加载冒烟。 |

最低验证组合：

```bash
bun run check:ci
bun run typecheck
bun test
```

涉及发布产物、schema、CLI 或 plugin bootstrap 时，再运行：

```bash
bun run build
bun run verify:release
bun run verify:host-smoke
```

## 3. 代码风格

遵循示例的 `biome.json` 和 `tsconfig.json`：

- 2 空格缩进。
- 行宽 80。
- LF 换行。
- TypeScript strict mode。
- ESM module。
- JavaScript/TypeScript 单引号。
- trailing commas enabled。
- `noExplicitAny` 在非测试文件为 warning，生产代码应避免 `any`。
- 测试文件允许更宽松的 mock 类型，但仍应保持可读。
- imports 交给 Biome organize，不手写复杂排序规则。

命名约定：

| 对象 | 命名 |
|---|---|
| 变量/函数 | `camelCase` |
| 类/接口/type alias | `PascalCase` |
| 常量 | `SCREAMING_SNAKE_CASE` 或模块内清晰常量名 |
| 文件 | 通常 `kebab-case.ts`，测试同名 `.test.ts` |
| hook factory | `create<Feature>Hook` |
| manager class | `<Feature>Manager` |
| config schema | `<Feature>ConfigSchema` |

## 4. 编码前固定阅读顺序

开始改代码前，先按任务范围读取：

1. `docs/examples/oh-my-opencode-slim/codemap.md`
2. `docs/examples/oh-my-opencode-slim/src/codemap.md`
3. 目标目录的 `codemap.md`
4. 目标文件和相邻测试
5. `src/index.ts` 中对应注册面
6. 用户文档中对应 guide
7. `AGENTS.md` 中开发流程和验证要求

如果目标目录没有 codemap 或 codemap 与源码不一致，以源码和测试为准，并把更新 codemap/docs 作为后续维护项。

## 5. 文件放置规则

| 变更类型 | 主要文件 | 必配测试/文档 |
|---|---|---|
| 新配置项 | `src/config/schema.ts`、`loader.ts`、相关 constants | `src/config/*.test.ts`、schema、`docs/configuration.md` |
| agent 行为 | `src/agents/<agent>.ts`、`src/agents/index.ts` | `src/agents/*.test.ts`、README/docs |
| tool | `src/tools/<feature>/`、`src/tools/index.ts`、`src/index.ts` | tool 单测、`docs/tools.md` 或独立 guide |
| hook | `src/hooks/<feature>/`、`src/hooks/index.ts`、`src/index.ts` | hook 单测、必要配置 docs |
| slash command | manager factory、`registerCommand`、`handleCommandExecuteBefore` | command handler 测试、用户 docs |
| session 状态机 | manager/hook + `src/utils/session*` | lifecycle、cleanup、并发、stale 测试 |
| multiplexer backend | `src/multiplexer/<backend>/`、`factory.ts` | backend/factory/session-manager 测试、docs |
| council 行为 | `src/council/`、`src/tools/council.ts`、schema | council manager/schema/tool 测试、`docs/council.md` |
| interview 行为 | `src/interview/` | service/parser/server/dashboard 测试、`docs/interview.md` |
| CLI 安装 | `src/cli/` | CLI config/io/provider/system 测试、installation docs |
| MCP | `src/mcp/`、agent MCP allowlist | MCP 测试、`docs/mcps.md` |
| 发布产物 | `scripts/`、`package.json`、schema | release/host smoke、README |

规则：`src/index.ts` 只做装配和顺序编排。业务逻辑必须下沉到 feature module。

## 6. 通用实现模式

### 6.1 factory-based registration

需要绑定 `ctx/config/state` 的功能，用工厂返回宿主可注册对象：

```typescript
export function createExampleHook(ctx: PluginInput, config: ExampleConfig) {
  return {
    async event(input: EventInput): Promise<void> {
      // ...
    },
    async 'tool.execute.after'(input: ToolInput, output: ToolOutput) {
      // ...
    },
  };
}
```

编码要求：

- 工厂只初始化必要状态。
- 不在模块顶层读取用户 config 或创建外部连接。
- 返回对象的 key 与 OpenCode hook surface 对齐。
- 注册顺序由 `src/index.ts` 控制。

### 6.2 schema-first config

新增长期配置项必须走 schema-first：

1. 在 `src/config/schema.ts` 或 feature schema 文件中定义 Zod schema。
2. 给出默认值或明确 runtime fallback。
3. 更新 `PluginConfig` 类型导出。
4. 更新 `loadPluginConfig` merge 逻辑，如果该字段需要 user/project nested merge。
5. 更新 install preset 生成逻辑，如果 starter config 需要出现。
6. 更新 `docs/configuration.md`。
7. 运行 `bun run generate-schema`。
8. 增加 schema/loader 测试。

禁止只在 `src/index.ts` 用 optional chaining 读取一个未入 schema 的字段。

### 6.3 状态机集中化

有以下任一情况时，应创建 manager class 或 hook state，不要散落在函数闭包里：

- 有 `Map`、`Set`、队列、计时器。
- 有 session lifecycle。
- 有并发去重。
- 有容量限制、TTL、LRU。
- 有跨 hook surface 的共享状态。

状态机必须包含：

- `remember/register/start` 类入口。
- `drop/cleanup/cleanupAll` 类清理。
- 对重复事件的幂等处理。
- 对 stale state 的处理。
- 测试中显式覆盖清理。

### 6.4 纯函数和副作用分离

像 `apply-patch`、`smartfetch`、`ast-grep` 一样拆分：

- `types.ts`：领域类型。
- `constants.ts`：常量和平台配置。
- `utils.ts`：纯格式化、解析、匹配。
- `network.ts` 或 `io.ts`：外部网络/文件。
- `tool.ts` 或 `index.ts`：宿主注册入口。
- `*.test.ts`：按纯函数、IO 策略和入口分别覆盖。

这样测试可以不依赖真实网络、真实 OpenCode host 或真实外部二进制。

## 7. 具体变更 playbook

### 7.1 新增配置项

必须执行：

- 在 schema 中定义类型、范围、默认值。
- 如是 nested object，确认 user config 和 project config 的 merge 行为。
- 如是 legacy 字段，保留 deprecated metadata，并在运行时输出可操作提示。
- 更新 generated JSON schema。
- 更新配置文档。
- 增加 invalid、default、merge、legacy 测试。

验收问题：

- `.jsonc` 和 `.json` 优先级是否符合现有 loader？
- 环境变量是否能覆盖，若能，优先级在哪里？
- preset 是否会覆盖根配置，还是根配置胜出？
- runtime switch 是否会留下 stale 字段？

### 7.2 新增 agent 或修改 agent

必须执行：

- 在 `src/agents/<agent>.ts` 写 factory。
- 在 `src/agents/index.ts` 注册内置 agent 或 custom agent 行为。
- 在 orchestrator prompt 中写清楚 role、permissions、delegate when、do not delegate when、rule of thumb。
- 在 `src/config/constants.ts` 更新 agent name、alias、protected/disabled 策略。
- 在 `src/config/agent-mcps.ts` 更新默认 MCP allowlist。
- 在 skill permission 相关模块同步 agent 可用技能。
- 增加测试：禁用 agent、displayName 冲突、prompt override、权限、custom prompt。
- 更新 README/docs。

编码注意：

- 只读 agent 不应获得写权限。
- execution agent 不应做研究和二次委派。
- displayName 不能与内部 agent 名称冲突。
- custom agent 没有 model 时应跳过并警告。

### 7.3 新增 tool

必须执行：

- 定义输入 schema 和输出格式。
- 对 path/URL/sessionID/model/tool output 做边界校验。
- 决定权限提示和 allow/deny 策略。
- 决定 timeout、retry、cache、降级。
- 将 OpenCode `ctx/client` 调用限制在 tool entry 或 helper 层。
- 在 `src/tools/index.ts` re-export。
- 在 `src/index.ts` 注册。
- 更新 docs。
- 增加单测：happy path、invalid input、permission denied、timeout、partial failure、output formatting。

安全基线：

- 文件路径必须 realpath 后仍在 workspace/worktree 内。
- symlink 出界必须拒绝或跳过。
- network redirect 必须限定 origin/pattern。
- 外部命令必须有 timeout 和明确参数数组。
- patch/replace 类工具遇到歧义必须 fail，不能猜。

### 7.4 新增 hook

必须执行：

- 在 `src/hooks/<feature>/` 中实现，不直接写进 `src/index.ts`。
- 在 `src/hooks/index.ts` export。
- 在 `src/index.ts` 按确定顺序注册。
- 明确 hook surface：before、after、messages transform、system transform、event、command。
- 明确 fail-open 或 fail-closed。
- 防止重复注入。
- 跳过非目标 agent/session。
- 跳过内部 notification 或 plugin 自己发出的提示。
- 增加测试覆盖空输入、无 text part、重复调用、非目标 agent、错误输出。

注册顺序要写进设计说明。例如：

- `tool.execute.before` 中，安全修复应在状态记录前。
- `tool.execute.after` 中，错误恢复应在 nudge 之前。
- system transform 中，所有追加完成后再 `collapseSystemInPlace`。

### 7.5 新增 slash command

采用 manager 模式：

- `registerCommand(opencodeConfig)` 只注册命令 metadata。
- `handleCommandExecuteBefore(input, output)` 拦截和直接写 output。
- 解析参数时拒绝多义输入。
- 空参数时给出可操作列表或当前状态。
- 成功执行时更新 runtime state，并通过 `client.config.update` 或对应 API 生效。

示例参考 `/preset`、`/subtask`、`/auto-continue`、`/goal`、`/interview`。

### 7.6 新增 session 生命周期能力

必须执行：

- 只在明确事件中创建状态，例如 `session.created`。
- 在 `session.deleted` 清理。
- 在 `session.status` 或 `session.idle` 做及时状态更新。
- 必要时加 polling fallback。
- 对重复 create/status/deleted 事件幂等。
- 对跨 plugin instance 的共享状态做去重。
- 对 missing session 设置 grace period。
- child session 完成后必须提取结果再 abort，避免丢内容。

测试至少覆盖：

- child session create。
- parentless session 忽略。
- duplicate create 不重复执行。
- idle/deleted cleanup。
- missing too long cleanup。
- resumed busy respawn 或 resume 行为。
- in-flight close 与后续 busy 的竞态。

### 7.7 新增 CLI 或安装行为

必须执行：

- CLI entry 只负责 dispatch 和 usage。
- config IO 使用 atomic write：临时文件、备份、失败回滚。
- dry-run 不写文件。
- reset 行为要明确覆盖范围。
- provider preset 生成要可测试。
- 安装 bundled skills 时只复制受控目录。
- 输出消息必须能指导用户下一步。
- 更新 installation docs。

注意：当前示例的 CLI codemap 指出安装流程是非交互式，后续不要在设计里假设仍有 TUI 交互，除非先实现并测试。

## 8. 错误处理和日志

### 8.1 错误分类

| 类型 | 策略 |
|---|---|
| 安全边界错误 | fail-closed，阻断执行，给出原因。 |
| 输入格式错误 | 返回可操作错误，不做隐式猜测。 |
| provider 空响应 | 可按配置 retry。 |
| provider timeout | 标记 timed_out，不无限重试。 |
| secondary model 失败 | 降级到基础内容。 |
| post-tool nudge 失败 | fail-open，记录日志。 |
| plugin init 失败 | log + appLog，抛出错误。 |
| 外部二进制缺失 | 探测、下载或提示诊断，不静默失败。 |

### 8.2 日志要求

日志应包含：

- feature/hook/tool 名称。
- sessionID、callID、agentName 等定位信息。
- 错误 message，不记录敏感 token。
- 操作结果：blocked、changed、skipped、retried、degraded、cleaned。

不要在日志里写完整提示词、完整网页内容、认证 header、API key 或用户私密文件内容。

## 9. 测试策略

示例项目的测试分布说明：hooks、tools、cli、utils、config 是高测试密度区域。新增代码按风险补测试，不只跑全量 happy path。

### 9.1 测试文件放置

- 源文件旁边放同名 `.test.ts`。
- 复杂目录可拆多个测试文件，如 `hook.test.ts`、`codec.test.ts`、`operations.test.ts`。
- 测试 mock OpenCode client，而不是依赖真实 host。
- 网络、外部命令、计时器、文件系统边界都应 mock 或用临时目录。

### 9.2 变更类型测试矩阵

| 变更 | 必测 |
|---|---|
| schema | valid、invalid、default、range、legacy、merge。 |
| loader | config precedence、JSONC、malformed ignored/warned、env override。 |
| agent | disabled、prompt replacement、append、model array、displayName、permissions。 |
| tool | input schema、permission、timeout、error、partial success、metadata/output。 |
| hook | target filter、dedupe、empty input、non-text parts、internal notification、order-sensitive behavior。 |
| session manager | create、reuse、alias、evict、cleanup、stale、duplicate event、race。 |
| multiplexer | backend auto detect、inside session、spawn、close、idle、deleted、polling fallback。 |
| council | preset resolution、parallel/serial、partial failure、all failure、timeout、retry-on-empty、depth exceeded。 |
| CLI | flags、dry-run、reset、atomic write、provider mappings、skills yes/no。 |
| docs/schema | generated schema updated、examples match actual config shape。 |

### 9.3 回归测试要求

修 bug 时必须先写能暴露原问题的测试，至少证明：

- 修复前会失败，或测试描述明确覆盖原失败条件。
- 修复后通过。
- 相邻兼容路径没有被破坏。

对并发和生命周期 bug，测试要覆盖顺序交错，不只覆盖单一路径。

## 10. 文档和 schema 同步

以下变化必须同步文档：

- 新增/修改配置。
- 新增/修改命令。
- 新增/修改工具。
- 新增/修改 agent 角色或权限。
- 改变默认行为、timeout、retry、cleanup。
- 改变安装流程、provider preset、技能安装。
- 改变发布文件列表。

同步范围：

- `docs/configuration.md`
- 相关 feature guide，例如 `docs/council.md`、`docs/tools.md`
- README 和多语言 README，如项目要求同步
- `oh-my-opencode-slim.schema.json`
- `codemap.md`，如果模块职责发生变化

如果代码变更不需要文档更新，最终说明中要明确原因。

## 11. 安全和权限基线

### 11.1 文件系统

- 任何用户传入路径都要解析到 workspace/worktree 内。
- symlink 出界拒绝或跳过。
- binary/large file 要跳过或截断。
- 写入前保持原 EOL/final newline 语义，除非需求明确改变。
- patch/replace 操作遇到多匹配、无匹配、上下文漂移过大时失败。

### 11.2 网络

- URL 标准化。
- redirect origin allowlist。
- timeout 和 bounded body read。
- 二进制响应与文本响应分支。
- cache key 包含影响结果的行为选项。
- secondary model 失败不应丢弃基础 fetch 内容。

### 11.3 外部进程

- 使用参数数组，不拼接 shell 字符串。
- 设置 timeout。
- 捕获 stdout/stderr 并限制输出。
- 缺 binary 时给诊断或受控下载。
- cleanup 使用 best-effort，但不能泄漏子进程。

### 11.4 OpenCode session

- child session 必须绑定 parentID。
- depth tracker 必须限制嵌套。
- 结果提取后再 abort。
- deleted/idle/status 都可能触发 cleanup。
- session alias 只在当前 parent session 内有效。
- `read_session` 类能力必须限制来源，不做通用 transcript 泄露工具。

### 11.5 权限和 MCP

- agent MCP allowlist 支持 `*` 和 `!name`，不要手写临时过滤。
- 用户显式 permission 不应被插件默认覆盖。
- custom agent 权限必须有默认策略。
- hidden/internal agent 不应暴露给用户无意调用。

## 12. 代码审查清单

提交前自查：

- 变更是否落在正确目录，`src/index.ts` 是否只做装配。
- 是否有 schema、docs、generated schema 同步需求。
- 新增状态是否有容量、清理、并发去重。
- 新增工具是否有路径/URL/权限/timeout。
- 新增 hook 是否防重复、跳过非目标、明确 fail 策略。
- 是否保留用户显式配置优先级。
- 是否没有静默吞掉安全或数据错误。
- 是否没有信任 provider 输出或外部命令输出。
- 是否有相邻测试和失败路径测试。
- 是否运行了相关验证命令。

## 13. 完成交付清单

编码完成后按顺序执行：

1. 运行最小相关测试，例如 `bun test -t "feature name"`。
2. 运行受影响目录测试或全量 `bun test`。
3. 运行 `bun run typecheck`。
4. 运行 `bun run check:ci`。
5. 涉及构建/发布/schema 时运行 `bun run build`。
6. 涉及 host bootstrap 时运行 `bun run verify:host-smoke`。
7. 检查 `git diff`，确认没有无关 churn。
8. 确认 docs/schema/README/codemap 是否需要同步。
9. 在最终说明中报告实际运行过的验证命令和结果。

## 14. 禁止事项

- 不要把复杂 feature 写成 `src/index.ts` 里的匿名大函数。
- 不要新增未入 schema 的用户配置。
- 不要只更新 README，不更新配置参考或 schema。
- 不要让 hook 隐式改变所有 agent 的消息。
- 不要让 tool 在无权限/无边界校验时读写文件或访问网络。
- 不要让 child session 无 cleanup 路径。
- 不要无限 retry。
- 不要用“兼容”为名静默改变旧配置语义。
- 不要把测试只写成 snapshot 或只测 happy path。
- 不要在生产代码里用 `any` 逃避类型设计。

## 15. 推荐实现节奏

后续编码任务建议用下面节奏：

1. 阅读目标目录 codemap 和相邻测试。
2. 写需求到运行面的映射。
3. 先补 schema/types/纯函数测试。
4. 写最小实现。
5. 接入 `src/index.ts`。
6. 补 hook/tool/session 失败路径测试。
7. 更新 docs/schema。
8. 跑验证命令。
9. 做一次 diff 级代码审查。

这个节奏和示例项目的工程形态一致：先定义契约和边界，再实现副作用，最后通过组合根接入宿主。
