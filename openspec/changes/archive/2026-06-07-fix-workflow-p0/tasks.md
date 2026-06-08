## 1. Schema 类型安全修复

- [x] 1.1 将 `WorkflowNodeSchema` 从 `z.union` 改为 `z.discriminatedUnion("type", [...])`，改善验证错误信息
- [x] 1.2 修复 `WorkflowNodeSchema` 类型标注，消除 `z.ZodTypeAny`，使 `z.infer` 导出精确联合类型
- [x] 1.3 从 `schema.ts` 导出 `WorkflowNode`、`WorkflowDefinition` 等类型（通过 `z.infer`），删除 `types.ts` 中重复定义
- [x] 1.4 更新所有 `types.ts` 的导入方，改为从 `schema.ts` 导入类型

## 2. 模板替换语法修复

- [x] 2.1 修改 `substituteOutputReferences`：将 `$node_id.output` 语法改为 `${{nodes.node_id.output}}`
- [x] 2.2 修改 `substituteParamReferences`：将 `{{params.xxx}}` 语法改为 `${{params.xxx}}`
- [x] 2.3 更新 `dag.test.ts` 中的模板替换测试用例以匹配新语法

## 3. DAG 并发调度修复

- [x] 3.1 重写 `runtime.ts` 的调度循环：替换 `for...of + await` 为 Promise.allSettled + 滑动窗口并发控制
- [x] 3.2 确保调度循环正确计算就绪节点数、运行中节点数，并在达到并发限制时等待

## 4. 测试更新与验证

- [x] 4.1 新增 DAG 并发调度测试：验证多节点真正并行执行、并发限制生效
- [x] 4.2 更新 schema 测试：验证 discriminatedUnion 错误信息改善
- [x] 4.3 更新模板替换测试：验证 `${{...}}` 新语法
- [x] 4.4 运行全量测试确认无回归，TypeScript 编译通过
