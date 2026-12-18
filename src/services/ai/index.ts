import type { TranslationKey } from '@/i18n'
import { AppError } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import {
  normalizeGoal,
  sanitizeCoach,
  sanitizeGoalPlan,
  sanitizeQuickAdd,
  sanitizeSuggestions,
} from './sanitize'
import {
  AiUnavailableError,
  type AiProvider,
  type CoachReport,
  type GoalPlan,
  type GoalPlanInput,
  type QuickAddInput,
  type QuickAddResult,
  type RitualSuggestion,
  type SuggestRitualsInput,
} from './types'

export type {
  AiProvider,
  AiStatus,
  CoachReport,
  GoalPlan,
  GoalPlanInput,
  QuickAddInput,
  QuickAddResult,
  RitualSuggestion,
  SuggestRitualsInput,
} from './types'
export { AiUnavailableError } from './types'
export { MAX_GOAL_LENGTH, MAX_QUICK_TEXT_LENGTH } from './sanitize'

/** Feature flag: AI entry points stay hidden unless VITE_AI_ENABLED is "true". */
export function isAiEnabled(): boolean {
  return import.meta.env.VITE_AI_ENABLED === 'true'
}

/** Default provider: the feature is off, every call is rejected. */
export const disabledProvider: AiProvider = {
  id: 'disabled',
  available: false,
  async suggestRituals(): Promise<RitualSuggestion[]> {
    throw new AiUnavailableError()
  },
  async quickAdd(): Promise<QuickAddResult | null> {
    throw new AiUnavailableError()
  },
  async planGoal(): Promise<GoalPlan | null> {
    throw new AiUnavailableError()
  },
  async weeklyCoach(): Promise<CoachReport | null> {
    throw new AiUnavailableError()
  },
}

const SERVER_ERRORS: Record<string, TranslationKey> = {
  quota_exceeded: 'ai.errorQuota',
  ai_disabled: 'ai.errorDisabled',
  ai_budget_exhausted: 'ai.errorBudget',
  ai_not_eligible: 'ai.errorNotEligible',
  ai_unavailable: 'ai.errorUnavailable',
}

/**
 * `functions.invoke` hides the JSON body of a non-2xx answer inside
 * `error.context` (a Response). Turns the server error code into an AppError.
 */
export async function toAiError(error: unknown): Promise<Error> {
  const context = (error as { context?: unknown } | null)?.context
  if (context instanceof Response) {
    try {
      const body = (await context.clone().json()) as { error?: unknown }
      if (typeof body.error === 'string') {
        return new AppError(
          SERVER_ERRORS[body.error] ?? 'ai.errorUnavailable',
          { cause: error },
        )
      }
    } catch {
      // Not JSON: fall through.
    }
    return new AppError('ai.errorUnavailable', { cause: error })
  }
  return error instanceof Error ? error : new Error('AI request failed')
}

/**
 * Calls the authenticated `ai-assist` Edge Function. The function owns the
 * provider key, the quota and the prompt, so the browser never talks to a
 * model directly.
 */
/**
 * Calls the authenticated `ai-assist` Edge Function. The function owns the
 * provider key, the quota and the prompts, so the browser never talks to a
 * model directly.
 */
async function invokeAi(body: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await supabase.functions.invoke('ai-assist', { body })
  if (error) throw await toAiError(error)
  return (data as { data?: unknown } | null)?.data
}

export const edgeFunctionProvider: AiProvider = {
  id: 'supabase-edge',
  available: true,
  async suggestRituals(
    input: SuggestRitualsInput,
  ): Promise<RitualSuggestion[]> {
    const goal = normalizeGoal(input.goal)
    if (!goal) return []
    const data = await invokeAi({
      feature: 'suggest_rituals',
      locale: input.locale,
      goal,
      existingTitles: (input.existingTitles ?? []).slice(0, 50),
      allowMaster: input.allowMaster === true,
    })
    return sanitizeSuggestions(data)
  },
  async quickAdd(input: QuickAddInput): Promise<QuickAddResult | null> {
    const text = input.text.replace(/\s+/g, ' ').trim().slice(0, 120)
    if (!text) return null
    const data = await invokeAi({
      feature: 'quick_add',
      locale: input.locale,
      text,
      allowMaster: input.allowMaster === true,
    })
    return sanitizeQuickAdd(data, input.allowMaster === true)
  },
  async planGoal(input: GoalPlanInput): Promise<GoalPlan | null> {
    const intent = normalizeGoal(input.intent)
    if (!intent) return null
    const data = await invokeAi({
      feature: 'goal_plan',
      locale: input.locale,
      intent,
      existingTitles: (input.existingTitles ?? []).slice(0, 50),
      allowMaster: input.allowMaster === true,
    })
    return sanitizeGoalPlan(data, input.allowMaster === true)
  },
  async weeklyCoach(locale): Promise<CoachReport | null> {
    return sanitizeCoach(await invokeAi({ feature: 'weekly_coach', locale }))
  },
}

export function getAiProvider(): AiProvider {
  return isAiEnabled() ? edgeFunctionProvider : disabledProvider
}
