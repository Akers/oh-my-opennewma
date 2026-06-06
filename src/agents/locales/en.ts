import type { BuiltinAgentId } from '../types';
import type { AgentLocale } from './zh-CN';

/**
 * English (en) locale definitions for built-in agents.
 *
 * Each entry provides a human-readable display name and description
 * in English.
 */

export const en: Record<BuiltinAgentId, AgentLocale> = {
  orchestrator: {
    displayName: 'Orchestrator',
    description:
      'Main controller agent responsible for task decomposition, routing, and sub-agent coordination.',
  },
  explorer: {
    displayName: 'Explorer',
    description:
      'Codebase search specialist for quickly locating files, symbols, and code patterns.',
  },
  librarian: {
    displayName: 'Librarian',
    description:
      'Documentation and API reference expert for fetching the latest library docs and official examples.',
  },
  oracle: {
    displayName: 'Oracle',
    description:
      'Senior technical advisor for architecture decisions, complex debugging, and code reviews.',
  },
  designer: {
    displayName: 'Designer',
    description:
      'UI/UX design specialist for frontend interfaces, responsive layouts, and visual consistency.',
  },
  fixer: {
    displayName: 'Fixer',
    description:
      'Fast execution specialist for efficient code editing and test writing.',
  },
  observer: {
    displayName: 'Observer',
    description:
      'Runtime monitoring agent that observes sub-agent execution and generates incremental reports.',
  },
  council: {
    displayName: 'Council',
    description:
      'Multi-agent review mechanism for improving code quality through parallel reviews.',
  },
  councillor: {
    displayName: 'Councillor',
    description:
      'Council reviewer that independently analyzes code and provides review feedback.',
  },
};
