import type { Difficulty } from '@/types'

/** Chart color of each difficulty: follows the category, never its position. */
export const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  novice: '#22c55e',
  adept: '#eab308',
  master: '#ef4444',
}
