/**
 * Workflow matcher for routing user requests to workflows.
 *
 * Evaluates explicit names, command-style triggers, tags, use cases,
 * task intent, and required capabilities to produce match results.
 */
import type { WorkflowIndexItem } from './index-schema';

/** Quick analysis of a user request */
export interface QuickAnalysis {
  /** Detected task type */
  taskType: string;
  /** Target scope if detected */
  target?: string;
  /** Whether the task mutates workspace */
  mutatesWorkspace: boolean;
  /** Estimated risk level */
  riskLevel: 'low' | 'medium' | 'high';
  /** Normalized keywords from the request */
  keywords: string[];
}

/** A single match candidate */
export interface WorkflowCandidate {
  /** The matched workflow index item */
  item: WorkflowIndexItem;
  /** Confidence score 0-1 */
  confidence: number;
  /** Human-readable reason for the match */
  reason: string;
}

/** Match result discriminated union */
export type MatchResult =
  | { kind: 'none'; analysis: QuickAnalysis }
  | {
      kind: 'single';
      workflow: WorkflowIndexItem;
      confidence: number;
      reason: string;
    }
  | {
      kind: 'multiple';
      candidates: WorkflowCandidate[];
      question: string;
    };

/** Confidence thresholds */
const CONFIDENCE_HIGH = 0.8;
const CONFIDENCE_MEDIUM = 0.5;
const CONFIDENCE_LOW = 0.3;

/**
 * Analyze a user prompt for workflow matching signals.
 *
 * Extracts keywords, detects task type, and assesses risk level
 * from the user request text.
 */
export function analyzePrompt(userPrompt: string): QuickAnalysis {
  const lower = userPrompt.toLowerCase();

  const keywords = extractKeywords(lower);
  const mutatesWorkspace = detectMutation(lower);
  const riskLevel = assessRisk(lower, mutatesWorkspace);
  const taskType = detectTaskType(lower);
  const target = detectTarget(lower);

  return { taskType, target, mutatesWorkspace, riskLevel, keywords };
}

/**
 * Match user request against available workflows.
 *
 * Returns single match, multiple matches, or no match based on
 * scoring of explicit names, triggers, tags, use cases, and keywords.
 *
 * @param userPrompt - The user's request text
 * @param workflows - Available workflow index items
 * @param analysis - Pre-computed prompt analysis
 */
export function matchWorkflow(
  userPrompt: string,
  workflows: WorkflowIndexItem[],
  analysis?: QuickAnalysis,
): MatchResult {
  const promptAnalysis = analysis ?? analyzePrompt(userPrompt);

  if (workflows.length === 0) {
    return { kind: 'none', analysis: promptAnalysis };
  }

  const candidates: WorkflowCandidate[] = [];

  for (const item of workflows) {
    const score = scoreWorkflow(userPrompt, item, promptAnalysis);
    if (score.confidence > 0) {
      candidates.push(score);
    }
  }

  candidates.sort((a, b) => b.confidence - a.confidence);

  if (candidates.length === 0) {
    return { kind: 'none', analysis: promptAnalysis };
  }

  if (candidates.length === 1) {
    const c = candidates[0];
    return {
      kind: 'single',
      workflow: c.item,
      confidence: c.confidence,
      reason: c.reason,
    };
  }

  // Check if top candidate is significantly better than the rest
  const top = candidates[0];
  const runner = candidates[1];
  if (
    top.confidence >= CONFIDENCE_HIGH &&
    top.confidence - runner.confidence >= 0.3
  ) {
    return {
      kind: 'single',
      workflow: top.item,
      confidence: top.confidence,
      reason: top.reason,
    };
  }

  return {
    kind: 'multiple',
    candidates,
    question: buildChoiceQuestion(candidates),
  };
}

/**
 * Score a single workflow against a user prompt.
 */
function scoreWorkflow(
  userPrompt: string,
  item: WorkflowIndexItem,
  analysis: QuickAnalysis,
): WorkflowCandidate {
  let confidence = 0;
  const reasons: string[] = [];
  const lower = userPrompt.toLowerCase();

  // 1. Explicit slash command trigger
  let slashMatch = false;
  for (const cmd of item.triggers.slash_commands) {
    if (lower.includes(cmd.toLowerCase())) {
      confidence = 1.0;
      reasons.push(`explicit command: ${cmd}`);
      slashMatch = true;
      break;
    }
  }

  // 2. Explicit workflow name mention (skip if slash already matched)
  if (!slashMatch && lower.includes(item.name.toLowerCase())) {
    confidence += 0.5;
    reasons.push(`name match: ${item.name}`);
  }

  // 3. Phrase triggers (skip if slash already matched)
  if (!slashMatch) {
    for (const phrase of item.triggers.phrases) {
      if (lower.includes(phrase.toLowerCase())) {
        confidence += 0.4;
        reasons.push(`phrase trigger: ${phrase}`);
        break;
      }
    }
  }

  // 4. Tag matching (skip if slash already matched)
  if (!slashMatch) {
    const tagMatches = item.tags.filter((tag) =>
      analysis.keywords.includes(tag.toLowerCase()),
    );
    if (tagMatches.length > 0) {
      confidence += 0.2 * Math.min(tagMatches.length, 3);
      reasons.push(`tags: ${tagMatches.join(', ')}`);
    }
  }

  // 5. When-to-use matching (skip if slash already matched)
  if (!slashMatch) {
    for (const whenUse of item.when_to_use) {
      const words = whenUse.toLowerCase().split(/\s+/);
      const matchCount = words.filter((w) =>
        w.length > 2 && analysis.keywords.includes(w),
      ).length;
      if (matchCount >= 2) {
        confidence += 0.15;
        reasons.push(`use-case match`);
        break;
      }
    }
  }

  // 6. When-NOT-to-use penalty (ALWAYS evaluated, even for slash commands)
  for (const whenNot of item.when_not_to_use) {
    const words = whenNot.toLowerCase().split(/\s+/);
    const matchCount = words.filter((w) =>
      w.length > 2 && analysis.keywords.includes(w),
    ).length;
    if (matchCount >= 2) {
      confidence -= 0.5;
      reasons.push(`excluded by: ${whenNot}`);
      break;
    }
  }

  confidence = Math.max(0, Math.min(1, confidence));

  return {
    item,
    confidence,
    reason:
      reasons.length > 0
        ? reasons.join('; ')
        : 'no strong match signal',
  };
}

/**
 * Extract normalized keywords from text.
 */
function extractKeywords(lower: string): string[] {
  const stopWords = new Set([
    'the',
    'a',
    'an',
    'is',
    'are',
    'was',
    'were',
    'be',
    'been',
    'being',
    'have',
    'has',
    'had',
    'do',
    'does',
    'did',
    'will',
    'would',
    'could',
    'should',
    'may',
    'might',
    'shall',
    'can',
    'to',
    'of',
    'in',
    'for',
    'on',
    'with',
    'at',
    'by',
    'from',
    'as',
    'into',
    'through',
    'during',
    'before',
    'after',
    'and',
    'but',
    'or',
    'not',
    'no',
    'nor',
    'so',
    'yet',
    'both',
    'either',
    'neither',
    'each',
    'every',
    'all',
    'any',
    'few',
    'more',
    'most',
    'other',
    'some',
    'such',
    'than',
    'too',
    'very',
    'just',
    'about',
    'above',
    'below',
    'this',
    'that',
    'these',
    'those',
    'it',
    'its',
    'my',
    'your',
    'his',
    'her',
    'our',
    'their',
    'me',
    'him',
    'us',
    'them',
    'i',
    'you',
    'he',
    'she',
    'we',
    'they',
    'what',
    'which',
    'who',
    'whom',
    'how',
    'when',
    'where',
    'why',
    'please',
  ]);

  return lower
    .split(/[\s,.!?;:'"()\[\]{}\/\\]+/)
    .filter((w) => w.length > 1 && !stopWords.has(w));
}

/**
 * Detect if the prompt implies workspace mutation.
 */
function detectMutation(lower: string): boolean {
  const mutationWords = [
    'fix',
    'implement',
    'change',
    'modify',
    'update',
    'delete',
    'remove',
    'add',
    'create',
    'write',
    'refactor',
    'rename',
    'move',
    'migrate',
    'patch',
  ];
  return mutationWords.some((w) => lower.includes(w));
}

/**
 * Assess risk level from prompt content.
 */
function assessRisk(
  lower: string,
  mutates: boolean,
): 'low' | 'medium' | 'high' {
  const highRiskWords = [
    'delete',
    'drop',
    'remove all',
    'truncate',
    'production',
    'deploy',
    'force',
  ];
  if (highRiskWords.some((w) => lower.includes(w))) return 'high';
  if (mutates) return 'medium';
  return 'low';
}

/**
 * Detect task type from prompt.
 */
function detectTaskType(lower: string): string {
  if (
    lower.includes('review') ||
    lower.includes('audit') ||
    lower.includes('check')
  )
    return 'review';
  if (
    lower.includes('fix') ||
    lower.includes('bug') ||
    lower.includes('error')
  )
    return 'bugfix';
  if (
    lower.includes('implement') ||
    lower.includes('add') ||
    lower.includes('create')
  )
    return 'implementation';
  if (
    lower.includes('refactor') ||
    lower.includes('migrate') ||
    lower.includes('rewrite')
  )
    return 'refactor';
  if (
    lower.includes('test') ||
    lower.includes('verify') ||
    lower.includes('validate')
  )
    return 'testing';
  if (
    lower.includes('analyze') ||
    lower.includes('investigate') ||
    lower.includes('explore')
  )
    return 'analysis';
  return 'general';
}

/**
 * Detect target scope from prompt.
 */
function detectTarget(lower: string): string | undefined {
  const patterns = [
    /\bfiles?\s+([^\s,]+)/i,
    /\bmodule\s+([^\s,]+)/i,
    /\bdirectory\s+([^\s,]+)/i,
    /\bfolder\s+([^\s,]+)/i,
    /\bin\s+([^\s,]+)/i,
  ];
  for (const p of patterns) {
    const m = lower.match(p);
    if (m?.[1]) return m[1];
  }
  return undefined;
}

/**
 * Build a human-readable question for multi-match scenarios.
 */
function buildChoiceQuestion(
  candidates: WorkflowCandidate[],
): string {
  const lines = candidates
    .slice(0, 5)
    .map(
      (c, i) =>
        `${i + 1}. ${c.item.name}: ${c.item.description || c.reason}`,
    );
  return `Multiple workflows matched. Please choose:\n${lines.join('\n')}`;
}

export {
  CONFIDENCE_HIGH,
  CONFIDENCE_LOW,
  CONFIDENCE_MEDIUM,
};
