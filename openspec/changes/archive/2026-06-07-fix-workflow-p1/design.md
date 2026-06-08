## Context

`src/workflow/` 模块在代码评审中发现 5 个 P1 级严重缺陷，涉及 DAG 失败判定、重试机制、环检测、原子性和数据格式。这些问题影响运行时可靠性和数据完整性，需要在 P0 修复之后、P2 修复之前处理。

当前涉及文件：`dag.ts`, `runtime.ts`, `temporary.ts`, `save.ts` 及对应测试。

## Goals / Non-Goals

**Goals:**
- 修复 `hasCriticalFailure` 使其正确识别所有类型的失败/阻塞节点
- 为重试机制增加超时控制、指数退避 + jitter、正确的 attempts 累计
- 实现真正的 DAG 环检测（DFS 拓扑排序）
- 修复 `save.ts` 使 formal 文件写入和 index 更新具有原子性
- 修复 `index.yaml` 使用 YAML 格式写入

**Non-Goals:**
- 不修复 P0 级问题（并发调度、模板语法、类型安全）
- 不修复 P2 级问题（workflow 级超时、in 模式、注入风险、事件补齐）
- 不引入新的外部依赖

## Decisions

### D1: hasCriticalFailure 修复 — 全面状态扫描

**选择**: 扫描所有节点，将 failed + blocked（依赖 failed 节点且无其他路径）标记为 critical。

**方案**:
1. 如果任何节点状态为 `failed` 且无重试剩余 → `hasCriticalFailure = true`
2. 如果存在 pending 节点但其所有依赖都已 failed/skipped → 这些节点标记为 blocked → `hasCriticalFailure = true`
3. 仅在所有节点 completed/skipped 时返回 false

**替代方案**: 仅检查 failed 节点 — 无法识别 blocked 节点

### D2: 重试机制 — 指数退避 + jitter

**选择**: 使用指数退避（base 2^attempt × baseDelay）加随机 jitter（±50%），增加单次重试超时。

**参数**:
- `baseDelay`: 1000ms（来自 node.retry.delay_ms 或默认）
- `maxAttempts`: 来自 node.retry.max_attempts
- `jitter`: `baseDelay × 2^attempt × (0.5 + Math.random())`
- `timeout`: 单次执行超时（来自 node.timeout_ms 或 workflow 级默认）

### D3: 环检测 — DFS 三色标记法

**选择**: 使用 DFS 三色标记法（WHITE/GRAY/BLACK）检测 DAG 中的环。

**方案**:
1. WHITE = 未访问，GRAY = 正在访问（在递归栈中），BLACK = 已完成
2. 遇到 GRAY 节点 → 检测到环
3. 在 `validateTemporaryWorkflow` 中调用

**替代方案**: Kahn 算法（拓扑排序后检查剩余节点）— 也能检测环，但三色法更直观

### D4: save.ts 原子性 — 双文件 + rename

**选择**: formal 文件写入也使用 tmp+rename 模式，index 和 formal 文件按顺序原子更新。

**方案**:
1. 写 formal 文件到 `.tmp` 后缀 → `renameSync` 到目标路径
2. 更新 index：读取现有 → 修改 → 写入 `.tmp` → `renameSync`
3. 两步在同一函数中顺序完成，任何步骤失败可回滚

### D5: YAML 写入 — 使用 js-yaml 或手动格式化

**选择**: 手动格式化为简单 YAML（index.yaml 结构简单，无需引入 js-yaml 依赖）。

**理由**: `WorkflowIndex` 结构扁平（entries 列表 + version），手写 YAML 格式化足以胜任，避免引入新依赖。

## Risks / Trade-offs

- **[重试延迟]** 指数退避会增加工作流总执行时间 → 用户可通过 `retry.delay_ms` 控制基础延迟
- **[环检测性能]** DFS 对大型 DAG 的复杂度为 O(V+E) → 工作流节点数量级通常 < 100，性能无忧
- **[YAML 兼容性]** 手动格式化 YAML 可能不如库精确 → index 结构简单，风险可控
- **[原子性边界]** 两步顺序操作非真正事务 → rename 本身是原子的，最坏情况是 formal 文件已写入但 index 未更新（可手动修复）
