import type { Difficulty, Locale } from '@/types'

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
}

export class AiUnavailableError extends Error {
  constructor(message = 'AI features are not available') {
    super(message)
    this.name = 'AiUnavailableError'
  }
}
