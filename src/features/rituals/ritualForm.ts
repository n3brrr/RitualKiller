import type { Difficulty, Frequency } from '@/types'

export interface RitualForm {
  title: string
  description: string
  difficulty: Difficulty
  frequency: Frequency
}

export const EMPTY_FORM: RitualForm = {
  title: '',
  description: '',
  difficulty: 'novice',
  frequency: 'daily',
}
