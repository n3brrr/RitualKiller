import { addDays, toDateKey } from '@/utils/dates'

export function emptyForm() {
  return {
    title: '',
    description: '',
    targetDate: toDateKey(addDays(new Date(), 30)),
    targetValue: 30,
    ritualIds: [] as string[],
  }
}

export type GoalForm = ReturnType<typeof emptyForm>
