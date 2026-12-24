import type { Difficulty } from '@/types'
import type {
  CoachReport,
  GoalPlan,
  QuickAddResult,
  RitualSuggestion,
} from './types'

const DIFFICULTIES: readonly Difficulty[] = ['novice', 'adept', 'master']
export const MAX_SUGGESTIONS = 5
export const MAX_GOAL_LENGTH = 200

/**
 * Model output is untrusted input: accept either an array or `{ rituals: [...] }`,
 * keep only well-formed items, clamp lengths to the database limits and default
 * unknown difficulties to "novice".
 */
export function sanitizeSuggestions(value: unknown): RitualSuggestion[] {
  const list = Array.isArray(value)
    ? value
    : value &&
        typeof value === 'object' &&
        Array.isArray((value as { rituals?: unknown }).rituals)
      ? (value as { rituals: unknown[] }).rituals
      : []

  return list
    .map((item): RitualSuggestion | null => {
      if (!item || typeof item !== 'object') return null
      const record = item as Record<string, unknown>
      const title =
        typeof record.title === 'string'
          ? record.title.trim().slice(0, 100)
          : ''
      if (!title) return null
      const description =
        typeof record.description === 'string'
          ? record.description.trim().slice(0, 500)
          : ''
      const difficulty = DIFFICULTIES.includes(record.difficulty as Difficulty)
        ? (record.difficulty as Difficulty)
        : 'novice'
      return { title, description, difficulty }
    })
    .filter((item): item is RitualSuggestion => item !== null)
    .slice(0, MAX_SUGGESTIONS)
}

/** Extracts the first JSON array or object from free-form model text. */
export function parseSuggestionsText(text: string): RitualSuggestion[] {
  const match = text.match(/\[[\s\S]*\]|\{[\s\S]*\}/)
  if (!match) return []
  try {
    return sanitizeSuggestions(JSON.parse(match[0]))
  } catch {
    return []
  }
}

/** Room for titles inside the 4096 bytes the Edge Function accepts. */
const MAX_TITLES_BYTES = 3000

/** Keeps the first titles that fit in the request (accents take two bytes). */
export function fitTitles(titles: string[]): string[] {
  const encoder = new TextEncoder()
  const kept: string[] = []
  let bytes = 0
  for (const title of titles.slice(0, 50)) {
    bytes += encoder.encode(JSON.stringify(title)).length + 1
    if (bytes > MAX_TITLES_BYTES) break
    kept.push(title)
  }
  return kept
}

/** Normalises the user goal before it is sent to any provider. */
export function normalizeGoal(goal: string): string {
  return goal.replace(/\s+/g, ' ').trim().slice(0, MAX_GOAL_LENGTH)
}

export const MAX_QUICK_TEXT_LENGTH = 120

/** Model output is untrusted: same rules as the Edge Function, applied again. */
export function sanitizeQuickAdd(
  value: unknown,
  allowMaster = false,
): QuickAddResult | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const title =
    typeof record.title === 'string' ? record.title.trim().slice(0, 100) : ''
  if (!title) return null
  let difficulty: Difficulty = DIFFICULTIES.includes(
    record.difficulty as Difficulty,
  )
    ? (record.difficulty as Difficulty)
    : 'novice'
  if (difficulty === 'master' && !allowMaster) difficulty = 'adept'
  return {
    title,
    description:
      typeof record.description === 'string'
        ? record.description.trim().slice(0, 500)
        : '',
    difficulty,
    frequency: record.frequency === 'weekly' ? 'weekly' : 'daily',
  }
}

function clampInt(value: unknown, min: number, max: number, fallback: number) {
  const n =
    typeof value === 'number' && Number.isFinite(value)
      ? Math.round(value)
      : fallback
  return Math.min(Math.max(n, min), max)
}

export function sanitizeGoalPlan(
  value: unknown,
  allowMaster = false,
): GoalPlan | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const title =
    typeof record.title === 'string' ? record.title.trim().slice(0, 80) : ''
  if (title.length < 2) return null
  const rituals = sanitizeSuggestions(record.rituals)
    .map((ritual) =>
      ritual.difficulty === 'master' && !allowMaster
        ? { ...ritual, difficulty: 'adept' as const }
        : ritual,
    )
    .slice(0, 3)
  if (rituals.length === 0) return null
  return {
    title,
    description:
      typeof record.description === 'string'
        ? record.description.trim().slice(0, 300)
        : '',
    targetValue: clampInt(record.targetValue, 1, 365, 30),
    days: clampInt(record.days, 7, 180, 30),
    rituals,
  }
}

export function sanitizeCoach(value: unknown): CoachReport | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const text = (key: string) =>
    typeof record[key] === 'string'
      ? (record[key] as string).trim().slice(0, 600)
      : ''
  const summary = text('summary')
  if (!summary) return null
  const id = record.focusRitualId
  return {
    summary,
    win: text('win'),
    focus: text('focus'),
    tip: text('tip'),
    focusRitualId: typeof id === 'string' && id ? id : null,
  }
}
