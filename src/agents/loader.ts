import { en } from './locales/en';
import type { AgentLocale } from './locales/zh-CN';
import { zhCN } from './locales/zh-CN';
import type { BuiltinAgentId } from './types';

export type Language = 'zh-CN' | 'en';

const LOCALES: Record<Language, Record<BuiltinAgentId, AgentLocale>> = {
  'zh-CN': zhCN,
  en,
};

/**
 * Get the agent locale definitions for a given language.
 * Falls back to 'zh-CN' if the language is not supported.
 */
export function getLocaleForLanguage(
  lang: string,
): Record<BuiltinAgentId, AgentLocale> {
  return LOCALES[lang as Language] ?? LOCALES['zh-CN'];
}

/**
 * Load the locale for a specific agent.
 *
 * @param agentId - The canonical agent ID
 * @param lang - Language preference ('zh-CN' | 'en')
 * @returns The agent's display name and description in the preferred language
 */
export function loadAgentLocale(
  agentId: BuiltinAgentId,
  lang: Language,
): AgentLocale {
  const locale = getLocaleForLanguage(lang);
  return locale[agentId];
}

/**
 * Load all agent locales for a given language.
 *
 * @param lang - Language preference
 * @returns Map of all built-in agent IDs to their locale entries
 */
export function loadAllLocales(
  lang: Language,
): Record<BuiltinAgentId, AgentLocale> {
  return getLocaleForLanguage(lang);
}
