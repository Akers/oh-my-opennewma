## Context

`src/workflow/` 模块在代码评审中发现 5 个 P2 级缺陷，涉及超时、匹配精度、安全性和事件完整性。这些问题影响健壮性但不会导致核心功能失效，适合在 P0/P1 修复之后处理。

涉及文件：`runtime.ts`, `matcher.ts`, `prompt-composer.ts`, `events.ts` 及对应测试。

## Goals / Non-Goals

**Goals:**
- 使 workflow 级 `timeout_ms` 参数生效，作为 DAG 执行全局超时
- 提高 `detectTarget` 匹配精度，减少误报
- 修复 slash command 匹配跳过惩罚评估的问题
- 转义上游输出中可能伪造结构标签的内容
- 补齐 3 个缺失的事件发射函数

**Non-Goals:**
- 不修复 P0/P1 级问题
- 不引入完整的 prompt sandbox 或沙箱执行环境
- 不修改 schema、DAG、save 等非直接相关模块

## Decisions

### D1: Workflow 级超时 — AbortSignal + setTimeout

**选择**: 在 `executeWorkflow` 入口创建 AbortController，设置 `setTimeout(controller.abort, workflow.timeout_ms)`。

**方案**:
1. 解析 `workflow.timeout_ms`（默认 300000ms = 5 分钟）
2. 创建 AbortController，将 signal 传递到调度循环
3. 每轮调度前检查 `signal.aborted`，如已超时则终止并标记 workflow 为 failed
4. 清理 timeout

**替代方案**: 在每个节点执行时传递 signal — 更精确但复杂度高，P2 级别不需要

### D2: detectTarget 精度 — 关键词边界匹配

**选择**: 将 `in` 操作符的模糊匹配改为带边界的正则匹配。

**方案**:
- `in` 模式改为 `\b${keyword}\b` 正则匹配
- 保留 `contains` 作为更宽松的备选
- 增加 `caseSensitive` 选项

**替代方案**: 使用 TF-IDF 或语义匹配 — 过度工程化

### D3: Slash command 惩罚评估 — 不提前返回

**选择**: slash command 匹配后不立即 return，继续评估 `when_not_to_use` 惩罚。

**方案**:
- slash command 匹配设置高基础分（1.0）
- 继续执行 `when_not_to_use` 检查，如匹配则扣分（-0.5）
- 最终得分 = slash 分 + 惩罚分

### D4: 提示词转义 — 结构标签隔离

**选择**: 在拼入上游输出时，对可能的伪造标签进行转义。

**方案**:
- 检测并转义 `---SECTION---`、`===BOUNDARY===` 等结构分隔符
- 将上游输出包裹在明确的边界标记内
- 不做完整的 markdown 转义（会破坏正常内容）

### D5: 事件补齐 — 3 个缺失发射函数

**选择**: 实现 `emitWorkflowCancelled`、`emitNodeSkipped`、`emitApprovalReceived`。

**方案**: 遵循现有 emit 函数的模式（事件类型 + payload + JSONL 写入）。

## Risks / Trade-offs

- **[超时精度]** setTimeout 不保证精确到毫秒级 → 工作流超时不需要毫秒精度，可接受
- **[正则性能]** `\b` 边界匹配对 Unicode 支持有限 → 英文关键词为主，影响小
- **[转义不完整]** 结构标签隔离不能防止所有注入 → 完整沙箱是 P3 工作
