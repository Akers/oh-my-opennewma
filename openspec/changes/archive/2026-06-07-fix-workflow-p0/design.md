## Context

`src/workflow/` 下的 workflow runtime 模块已完成初始实现（29 个任务，174 个测试通过），但代码评审发现 4 个 P0 级严重缺陷。这些问题直接影响运行时正确性和类型安全：

1. **DAG 并发退化为串行**：`runtime.ts` 使用 `for...of + await` 逐节点等待，`max_concurrency` 参数形同虚设
2. **模板替换语法错误**：实现使用 `$node_id.output` / `{{params.xxx}}`，而设计文档定义的是 `${{nodes.xxx.output}}` / `${{params.xxx}}`
3. **Zod union 错误信息糟糕**：`z.union` 在验证失败时输出 8 份子错误，应改用 `z.discriminatedUnion`
4. **类型退化为 any**：`WorkflowNodeSchema` 标注为 `z.ZodTypeAny`，导致 `z.infer` 结果为 `any`，下游全部失去类型保护

当前涉及文件：`dag.ts`, `runtime.ts`, `schema.ts`, `types.ts` 及对应测试。

## Goals / Non-Goals

**Goals:**
- 修复 DAG 调度器，使 `max_concurrency` 真正生效，支持多节点并行执行
- 对齐模板替换语法与设计文档 `${{...}}` 规范
- 使用 `z.discriminatedUnion` 替换 `z.union`，改善验证错误信息
- 消除 `z.ZodTypeAny` 标注，通过 `z.infer` 导出精确类型
- 统一 `types.ts` 与 `schema.ts` 的类型定义，消除漂移风险

**Non-Goals:**
- 不修复 P1/P2 级问题（`hasCriticalFailure` 逻辑、重试机制、原子性等）
- 不新增功能（如 workflow 级超时、AbortSignal 支持等）
- 不修改 matcher、discovery、save 等非直接相关模块

## Decisions

### D1: 并发调度方案 — Promise.allSettled + 滑动窗口

**选择**: 使用 `Promise.allSettled` 配合滑动窗口控制并发度。

**方案**:
1. 每轮调度：从 `calculateReadyNodes()` 获取就绪节点
2. 取前 `concurrency - runningCount` 个节点启动执行
3. 使用 `Promise.allSettled` 等待任意运行中节点完成
4. 重复直到 DAG 完成

**替代方案**:
- A) `Promise.all` 批量执行 — 无法限制并发数
- B) 第三方库 `p-limit` — 引入外部依赖，过度

**理由**: 滑动窗口精确控制并发度，纯标准库实现，与现有 DAG 状态机无缝集成。

### D2: 模板替换语法 — 统一为 `${{...}}`

**选择**: 统一使用 `${{nodes.xxx.output}}` 和 `${{params.xxx}}` 语法。

**修改**:
- `dag.ts` 中 `substituteOutputReferences`: `$node_id.output` → `${{nodes.node_id.output}}`
- `dag.ts` 中 `substituteParamReferences`: `{{params.xxx}}` → `${{params.xxx}}`
- 正则表达式相应更新

**理由**: 与设计文档 `lightweight-dynamic-workflow-engine.md` 的 "Prompt Composition" 章节保持一致。

### D3: discriminatedUnion — 基于 `type` 字段区分

**选择**: 使用 `z.discriminatedUnion("type", [...])` 替换 `z.union([...])`。

**影响**: 验证失败时只报告匹配的子 schema 错误，而非 8 份全部输出。

**约束**: Zod 的 `discriminatedUnion` 要求所有变体共享同一个判别字段（`type`），当前 schema 已满足此条件。

### D4: 类型导出策略 — schema 单一真相源

**选择**: 从 `schema.ts` 通过 `z.infer` 导出所有类型，`types.ts` 仅保留运行时枚举和接口（非 schema 相关）。

**迁移**:
- `WorkflowNode` → `z.infer<typeof WorkflowNodeSchema>`（精确联合类型）
- `WorkflowDefinition` → `z.infer<typeof WorkflowSchema>`
- 删除 `types.ts` 中与 schema 重复的类型定义

**理由**: 单一真相源消除漂移，`z.infer` 自动与 schema 保持同步。

## Risks / Trade-offs

- **[Breaking Change]** 模板语法变更会破坏依赖旧语法的调用方 → 当前无外部调用方，风险可控；在 CHANGELOG 中标注
- **[类型收窄]** `WorkflowNode` 从 `any` 变为精确联合类型，下游 `node.type` 判断后的类型收窄可能需要适配 → 评审确认下游代码已使用 `node.type` 判断，收窄后更安全
- **[并发复杂度]** 滑动窗口引入异步竞态 → DAG 状态通过 `markNodeRunning/markNodeCompleted` 原子更新，且调度循环是单线程顺序的（只在 Promise.allSettled 等待期间并行）
- **[discriminatedUnion 限制]** Zod 要求所有变体必须包含判别字段 → 已确认所有 8 种节点类型都有 `type` 字段
