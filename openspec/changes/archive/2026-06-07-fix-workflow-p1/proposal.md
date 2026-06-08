## Why

代码评审发现 workflow runtime 存在 5 个 P1 级严重缺陷：`hasCriticalFailure` 算法逻辑错误导致阻塞节点永远不被识别、重试逻辑缺少超时控制和 jitter、临时工作流的环检测名不副实（只做引用完整性）、`save.ts` 原子性破损（formal 文件和 index 不在同一事务）、以及 `index.yaml` 用 JSON 写入而非 YAML。这些问题影响运行时可靠性和数据完整性。

## What Changes

- 修复 `hasCriticalFailure` 算法：正确识别 blocked 节点，不再仅依赖"无 pending 节点"条件
- 改进重试逻辑：增加超时控制、指数退避 + jitter、正确的 attempts 累计
- 修复 `validateTemporaryWorkflow`：实现真正的环检测（基于 DFS 的拓扑排序）
- 修复 `save.ts` 原子性：formal 文件和 index 更新在同一事务中完成，formal 文件本身也使用原子写入
- 修复 `index.yaml` 写入：使用 YAML 格式而非 JSON

## Capabilities

### New Capabilities

(无新增能力)

### Modified Capabilities

- `workflow-runtime`: DAG 失败判定修复、重试机制改进、环检测修复、保存原子性修复、YAML 格式修复

## Impact

- **源文件**: `src/workflow/dag.ts`, `src/workflow/runtime.ts`, `src/workflow/temporary.ts`, `src/workflow/save.ts`
- **测试文件**: `tests/workflow/dag.test.ts`, `tests/workflow/temporary.test.ts` 及可能的新增测试
- **数据格式**: `index.yaml` 文件格式从 JSON 变为 YAML（需要迁移现有文件，如有）
