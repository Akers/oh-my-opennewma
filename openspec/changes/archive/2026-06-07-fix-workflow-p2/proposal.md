## Why

代码评审发现 workflow runtime 存在 5 个 P2 级缺陷：workflow 级 `timeout_ms` 参数完全未使用、`detectTarget` 的 `in` 模式过度匹配导致误报、slash command 匹配后跳过 `when_not_to_use` 惩罚评估、提示词注入风险（上游输出未转义）、以及事件类型声明 11 种但只实现 8 种发射函数。这些问题影响健壮性、安全性和功能完整性。

## What Changes

- 实现 workflow 级 `timeout_ms`：作为 DAG 执行的全局超时上限
- 修复 `detectTarget` 的 `in` 模式过度匹配：改用更精确的匹配策略
- 修复 slash command 匹配后跳过惩罚评估的问题
- 增加提示词输出转义：防止上游节点输出伪造结构标签
- 补齐缺失的事件发射函数：`workflow_cancelled`、`node_skipped`、`approval_received`

## Capabilities

### New Capabilities

(无新增能力)

### Modified Capabilities

- `workflow-runtime`: 全局超时、匹配精度、提示词安全、事件完整性

## Impact

- **源文件**: `src/workflow/runtime.ts`, `src/workflow/matcher.ts`, `src/workflow/prompt-composer.ts`, `src/workflow/events.ts`
- **测试文件**: 对应测试文件更新
- **API 影响**: 新增 3 个事件发射函数，`WorkflowEventType` 已声明但未实现的类型现在有对应实现
