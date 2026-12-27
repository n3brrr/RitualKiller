import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { INPUT_CLASS } from '@/components/ui/inputClass'
import { AiGoalPlan } from '@/components/oracle/AiGoalPlan'
import { useI18n } from '@/i18n'
import type { GoalPlan } from '@/services/ai'
import type { Ritual } from '@/types'
import { toDateKey } from '@/utils/dates'
import type { GoalForm } from '../goalForm'

/** Form to create or edit a goal; the page validates and saves it. */
export function GoalFormPanel({
  form,
  setForm,
  editing,
  error,
  saving,
  rituals,
  canUseMaster,
  onApplyPlan,
  onSubmit,
}: {
  form: GoalForm
  setForm: React.Dispatch<React.SetStateAction<GoalForm>>
  editing: boolean
  error: string | null
  saving: boolean
  rituals: Ritual[]
  canUseMaster: boolean
  onApplyPlan: (plan: GoalPlan) => Promise<void>
  onSubmit: (event: React.FormEvent) => void
}) {
  const { t } = useI18n()

  const toggleRitual = (id: string) => {
    setForm((current) => ({
      ...current,
      ritualIds: current.ritualIds.includes(id)
        ? current.ritualIds.filter((item) => item !== id)
        : [...current.ritualIds, id],
    }))
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
    >
      <h2 className="text-lg font-semibold text-white">
        {editing ? t('goals.editTitle') : t('goals.new')}
      </h2>
      {error && <Alert tone="error">{error}</Alert>}
      {!editing && (
        <AiGoalPlan
          existingTitles={rituals.map((ritual) => ritual.title)}
          allowMaster={canUseMaster}
          onApply={onApplyPlan}
        />
      )}
      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-zinc-400">
          {t('goals.titleLabel')}
        </span>
        <Input
          type="text"
          value={form.title}
          onChange={(event) => setForm({ ...form, title: event.target.value })}
          maxLength={120}
          required
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-zinc-400">
          {t('goals.description')}
        </span>
        <textarea
          value={form.description}
          onChange={(event) =>
            setForm({ ...form, description: event.target.value })
          }
          maxLength={500}
          rows={2}
          className={`${INPUT_CLASS} py-2`}
        />
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-400">
            {t('goals.targetDate')}
          </span>
          <Input
            type="date"
            value={form.targetDate}
            min={editing ? undefined : toDateKey()}
            onChange={(event) =>
              setForm({ ...form, targetDate: event.target.value })
            }
            required
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-400">
            {t('goals.targetValue')}
          </span>
          <Input
            type="number"
            min={1}
            max={10000}
            value={form.targetValue}
            onChange={(event) =>
              setForm({
                ...form,
                targetValue: Math.max(1, Number(event.target.value)),
              })
            }
          />
        </label>
      </div>

      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-zinc-400">
          {t('goals.linked')}
        </legend>
        <p className="mb-2 text-xs text-zinc-400">{t('goals.ritualsHint')}</p>
        <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-zinc-800 p-2">
          {rituals.length === 0 && (
            <p className="p-2 text-sm text-zinc-400">{t('goals.noRituals')}</p>
          )}
          {rituals.map((ritual) => (
            <label
              key={ritual.id}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-zinc-900"
            >
              <input
                type="checkbox"
                checked={form.ritualIds.includes(ritual.id)}
                onChange={() => toggleRitual(ritual.id)}
                className="h-4 w-4 accent-ritual-accent"
              />
              <span className="text-sm text-zinc-300">{ritual.title}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <Button type="submit" disabled={saving} className="w-full sm:w-auto">
        {saving
          ? t('common.saving')
          : editing
            ? t('common.save')
            : t('common.create')}
      </Button>
    </form>
  )
}
