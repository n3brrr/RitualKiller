import type { useRituals } from '@/hooks/useRituals'
import { useToast } from '@/hooks/useToast'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { templateText, type RitualTemplate } from '@/data/ritualLibrary'
import type { Ritual } from '@/types'
import { completionReasonKey } from '@/utils/ritualMessages'

type RitualMutations = Pick<
  ReturnType<typeof useRituals>,
  | 'createRitual'
  | 'restoreRitual'
  | 'completeRitual'
  | 'completeYesterday'
  | 'undoRitual'
>

/** One-tap actions of the Rituals page: each one reports its result as a toast. */
export function useRitualActions(
  {
    createRitual,
    restoreRitual,
    completeRitual,
    completeYesterday,
    undoRitual,
  }: RitualMutations,
  isDone: (ritual: Ritual) => boolean,
) {
  const { t } = useI18n()
  const toast = useToast()

  const handleImport = async (template: RitualTemplate) => {
    try {
      await createRitual({
        ...templateText(template, t),
        difficulty: template.difficulty,
        frequency: template.frequency,
      })
      toast.success(t('habits.added'))
    } catch (importError) {
      toast.error(errorMessage(importError, t))
    }
  }

  const handleToggle = async (ritual: Ritual) => {
    try {
      if (isDone(ritual)) {
        const result = await undoRitual(ritual.id)
        if (!result.success) toast.error(t(completionReasonKey(result.reason)))
      } else {
        const result = await completeRitual(ritual.id)
        if (result.success) {
          toast.success(
            t('habits.completedToast', { essence: result.essence_gained ?? 0 }),
          )
        } else {
          toast.error(t(completionReasonKey(result.reason)))
        }
      }
    } catch (toggleError) {
      toast.error(errorMessage(toggleError, t))
    }
  }

  const handleMarkYesterday = async (ritual: Ritual) => {
    try {
      const result = await completeYesterday(ritual.id)
      if (result.success) {
        toast.success(
          t('habits.yesterdayToast', { essence: result.essence_gained ?? 0 }),
        )
      } else {
        toast.error(t(completionReasonKey(result.reason)))
      }
    } catch (yesterdayError) {
      toast.error(errorMessage(yesterdayError, t))
    }
  }

  const handleRestore = async (ritual: Ritual) => {
    try {
      await restoreRitual(ritual.id)
      toast.success(t('habits.restored'))
    } catch (restoreError) {
      toast.error(errorMessage(restoreError, t))
    }
  }

  return { handleImport, handleToggle, handleMarkYesterday, handleRestore }
}
