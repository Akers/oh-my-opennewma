## Why

代码评审发现 workflow runtime 存在 4 个 P0 级严重缺陷：DAG 并发调度退化为串行执行、模板替换语法与设计 spec 不一致、Zod schema 使用 `z.union` 而非 `z.discriminatedUnion` 导致错误信息不可用、以及 `z.ZodTypeAny` 标注导致全链路类型退化为 `any`。这些问题直接影响运行时正确性和类型安全，必须立即修复。

## What Changes

- **BREAKING** 修复 DAG 并发调度：将 `runtime.ts` 中的 `for...of + await` 串行循环替换为真正的并发调度（`Promise.allSettled` + 滑动窗口），使 `max_concurrency` 参数生效
- **BREAKING** 修复模板替换语法：将 `$node_id.output` → `${{nodes.xxx.output}}`、`{{params.xxx}}` → `${{params.xxx}}`，与设计文档 `lightweight-dynamic-workflow-engine.md` 保持一致
- 修复 `schema.ts` 中 `WorkflowNodeSchema`：从 `z.union` 改为 `z.discriminatedUnion("type", ...)`，改善验证错误信息
- 修复 `WorkflowNodeSchema` 类型标注：从 `z.ZodTypeAny` 改为正确的联合推断类型，消除 `WorkflowNode` 的 `any` 退化
- 消除 `types.ts` 与 `schema.ts` 的类型重复：统一通过 `z.infer` 从 schema 导出类型，消除漂移风险

## Capabilities

### New Capabilities

(无新增能力)

### Modified Capabilities

- `workflow-runtime`: DAG 并发调度修复、模板替换语法对齐、Zod schema 类型安全修复

## Impact

- **源文件**: `src/workflow/dag.ts`, `src/workflow/runtime.ts`, `src/workflow/schema.ts`, `src/workflow/types.ts`
- **测试文件**: `tests/workflow/dag.test.ts`, `tests/workflow/schema.test.ts` 及可能的新增测试
- **API 影响**: 模板替换语法变更会破坏依赖旧语法的调用方（目前无外部调用方）
- **类型影响**: `WorkflowNode` 类型从 `any` 变为精确联合类型，下游消费代码可能需要适配
