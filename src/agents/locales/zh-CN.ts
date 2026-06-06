import type { BuiltinAgentId } from '../types';

/**
 * Chinese (zh-CN) locale definitions for built-in agents.
 *
 * Each entry provides a human-readable display name and description
 * in Simplified Chinese.
 */

export interface AgentLocale {
  displayName: string;
  description: string;
}

export const zhCN: Record<BuiltinAgentId, AgentLocale> = {
  orchestrator: {
    displayName: 'Orchestrator（编排器）',
    description: '主控 Agent，负责任务分解、路由调度和子 Agent 协调。',
  },
  explorer: {
    displayName: 'Explorer（探索器）',
    description: '代码库搜索专家，负责快速定位文件、符号和代码模式。',
  },
  librarian: {
    displayName: 'Librarian（文档助手）',
    description: '文档和 API 参考查询专家，获取最新库文档和官方示例。',
  },
  oracle: {
    displayName: 'Oracle（技术顾问）',
    description: '高级技术顾问，负责架构决策、复杂调试和代码评审。',
  },
  designer: {
    displayName: 'Designer（UI 设计师）',
    description: 'UI/UX 设计专家，负责前端界面、响应式布局和视觉一致性。',
  },
  fixer: {
    displayName: 'Fixer（执行器）',
    description: '快速执行专家，高效完成代码编辑和测试编写任务。',
  },
  observer: {
    displayName: 'Observer（观察器）',
    description: '运行监控 Agent，观察子 Agent 执行并生成增量报告。',
  },
  council: {
    displayName: 'Council（委员会）',
    description: '多 Agent 评审机制，通过并行评审提升代码质量。',
  },
  councillor: {
    displayName: 'Councillor（评审员）',
    description: '委员会评审员，独立分析代码并提供评审意见。',
  },
};
