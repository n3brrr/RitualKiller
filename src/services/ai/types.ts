import type { Difficulty, Frequency, Locale } from '@/types'

/** A ritual proposed by an AI provider, already validated and trimmed. */
export interface RitualSuggestion {
  title: string
  description: string
  difficulty: Difficulty
}

export interface SuggestRitualsInput {
  /** What the user wants to achieve, free text (max 200 characters). */
  goal: string
  /** The answer must be written in the user's language. */
  locale: Locale
  /** Titles of the user's active rituals, to avoid duplicates (max 50). */
  existingTitles?: string[]
  /** False unless the user owns the Binding Contract (master difficulty). */
  allowMaster?: boolean
}

export interface QuickAddInput {
  /** One sentence describing the habit (max 120 characters). */
  text: string
  locale: Locale
  allowMaster?: boolean
}

export interface QuickAddResult {
  title: string
  description: string
  difficulty: Difficulty
  frequency: Frequency
}

export interface GoalPlanInput {
  intent: string
  locale: Locale
  existingTitles?: string[]
  allowMaster?: boolean
}

export interface GoalPlan {
  title: string
  description: string
  targetValue: number
  /** Days from today until the deadline. */
  days: number
  rituals: RitualSuggestion[]
}

export interface CoachReport {
  summary: string
  win: string
  focus: string
  tip: string
  /** Position (1-based, by creation order) of the ritual that needs attention. */
  focusRitualId: string | null
}

/** What the signed-in user may know about AI availability (RPC `ai_status`). */
export interface AiStatus {
  /** Global kill switch is on. */
  enabled: boolean
  consent: boolean
  eligible: boolean
  /** Why the user cannot use AI, or null. */
  reason: string | null
  dailyLimit: number
  dailyRemaining: number
  features: Record<string, { limit: number; remaining: number }>
}

/**
 * Contract every AI integration must implement.
 *
 * Model calls never run in the browser: providers talk to a server-side endpoint
 * (see supabase/functions/ai-assist) that validates the session, applies
 * the per-user quota and keeps any provider key as a server secret.
 */
export interface AiProvider {
  readonly id: string
  /** False when the feature flag is off or no backend is configured. */
  readonly available: boolean
  suggestRituals(input: SuggestRitualsInput): Promise<RitualSuggestion[]>
  quickAdd(input: QuickAddInput): Promise<QuickAddResult | null>
  planGoal(input: GoalPlanInput): Promise<GoalPlan | null>
  weeklyCoach(locale: Locale): Promise<CoachReport | null>
}

export class AiUnavailableError extends Error {
  constructor(message = 'AI features are not available') {
    super(message)
    this.name = 'AiUnavailableError'
  }
}
