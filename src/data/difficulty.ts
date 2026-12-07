import type { Difficulty } from '@/types'

/** Chart color of each difficulty: follows the category, never its position. */
export const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  novice: '#22c55e',
  adept: '#eab308',
  master: '#ef4444',
}

/** Text color of the difficulty label, shared by the card and the library. */
export const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  novice: 'text-green-400',
  adept: 'text-yellow-400',
  master: 'text-red-400',
}
