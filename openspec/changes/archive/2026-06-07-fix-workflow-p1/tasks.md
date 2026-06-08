## 1. hasCriticalFailure 修复

- [x] 1.1 重写 `hasCriticalFailure` 逻辑：扫描所有节点，正确识别 failed（无重试剩余）和 blocked（依赖全部失败/跳过）节点
- [x] 1.2 新增测试：验证 failed 节点检测、blocked 节点检测、全部完成返回 false

## 2. 重试机制改进

- [x] 2.1 实现指数退避 + jitter 计算：`baseDelay × 2^attempt × (0.5 + Math.random())`
- [x] 2.2 修复 attempts 累计：确保每次重试正确递增而非重置为 1
- [x] 2.3 增加单次执行超时控制（基于 node.timeout_ms 或 workflow 级默认）
- [x] 2.4 新增重试机制测试：验证退避时间、attempts 累计、超时行为

## 3. 环检测修复

- [x] 3.1 实现 DFS 三色标记法环检测算法（WHITE/GRAY/BLACK）
- [x] 3.2 替换 `validateTemporaryWorkflow` 中的引用完整性检查为真正的环检测
- [x] 3.3 新增环检测测试：简单环、自环、无环通过

## 4. Save 原子性修复

- [x] 4.1 formal 文件写入改为 tmp+rename 模式
- [x] 4.2 确保 index 更新也使用 tmp+rename，在 formal 文件写入成功后执行
- [x] 4.3 新增 save 原子性测试

## 5. YAML 格式修复

- [x] 5.1 将 `updateIndexAtomically` 中的 `JSON.stringify` 替换为 YAML 格式化输出
- [x] 5.2 新增测试：验证写入的 index.yaml 是合法 YAML 格式

## 6. 验证

- [x] 6.1 运行全量测试确认无回归，TypeScript 编译通过
