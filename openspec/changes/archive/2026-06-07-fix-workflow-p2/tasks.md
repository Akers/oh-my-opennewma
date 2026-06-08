## 1. Workflow 全局超时

- [x] 1.1 在 `executeWorkflow` 入口实现 AbortController + setTimeout 全局超时
- [x] 1.2 调度循环每轮检查 `signal.aborted`，超时时终止并标记 failed
- [x] 1.3 默认超时 300000ms，清理 timeout 防止泄漏
- [x] 1.4 新增超时测试：超时终止、正常完成清理

## 2. 匹配精度修复

- [x] 2.1 将 `detectTarget` 的 `in` 模式改为 `\b` 词边界正则匹配
- [x] 2.2 修复 slash command 匹配后不跳过 `when_not_to_use` 惩罚评估
- [x] 2.3 更新 matcher 测试：验证边界匹配、惩罚评估

## 3. 提示词安全

- [x] 3.1 实现 `escapeStructuralDelimiters` 函数：转义 `---SECTION---` 等分隔符
- [x] 3.2 在 `composeAgentPrompt` 中对上游输出应用转义
- [x] 3.3 新增测试：伪造分隔符被转义、正常内容不变

## 4. 事件补齐

- [x] 4.1 实现 `emitWorkflowCancelled` 事件发射函数
- [x] 4.2 实现 `emitNodeSkipped` 事件发射函数
- [x] 4.3 实现 `emitApprovalReceived` 事件发射函数
- [x] 4.4 新增测试：验证 3 个新事件正确写入

## 5. 验证

- [x] 5.1 运行全量测试确认无回归，TypeScript 编译通过
