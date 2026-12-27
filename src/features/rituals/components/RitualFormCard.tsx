import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { INPUT_CLASS } from '@/components/ui/inputClass'
import { AiQuickAdd } from '@/components/oracle/AiQuickAdd'
import { difficultyKeys, frequencyKeys, useI18n } from '@/i18n'
import type { Difficulty, Frequency } from '@/types'
import { ritualReward } from '@/utils/rewards'
import type { RitualForm } from '../ritualForm'

const DIFFICULTIES: Difficulty[] = ['novice', 'adept', 'master']
const FREQUENCIES: Frequency[] = ['daily', 'weekly']

/** Form to create or edit a ritual; the page validates and saves it. */
export function RitualFormCard({
  form,
  editing,
  error,
  saving,
  canUseMaster,
  onChange,
  onSubmit,
}: {
  form: RitualForm
  editing: boolean
  error: string | null
  saving: boolean
  canUseMaster: boolean
  onChange: (form: RitualForm) => void
  onSubmit: (event: React.FormEvent) => void
}) {
  const { t } = useI18n()
  const reward = ritualReward(form.difficulty, form.frequency)

  return (
    <Card as="section">
      <h2 className="mb-4 text-lg font-semibold text-white">
        {editing ? t('habits.editTitle') : t('habits.new')}
      </h2>
      {error && (
        <div className="mb-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
      {!editing && (
        <AiQuickAdd allowMaster={canUseMaster} onResult={onChange} />
      )}
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label={t('habits.titleLabel')}>
          <Input
            type="text"
            value={form.title}
            onChange={(event) =>
              onChange({ ...form, title: event.target.value })
            }
            maxLength={100}
            required
            placeholder={t('habits.titlePlaceholder')}
          />
        </Field>

        <Field label={t('habits.description')}>
          <textarea
            value={form.description}
            onChange={(event) =>
              onChange({ ...form, description: event.target.value })
            }
            maxLength={500}
            rows={2}
            placeholder={t('habits.descriptionPlaceholder')}
            className={`${INPUT_CLASS} py-2`}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={t('habits.difficulty')}>
            <select
              value={form.difficulty}
              onChange={(event) =>
                onChange({
                  ...form,
                  difficulty: event.target.value as Difficulty,
                })
              }
              className={INPUT_CLASS}
            >
              {DIFFICULTIES.map((value) => {
                const locked = value === 'master' && !canUseMaster
                return (
                  <option key={value} value={value} disabled={locked}>
                    {t(difficultyKeys[value])}
                    {locked ? ` (${t('habits.masterLocked')})` : ''}
                  </option>
                )
              })}
            </select>
          </Field>

          <Field label={t('habits.frequency')}>
            <select
              value={form.frequency}
              onChange={(event) =>
                onChange({
                  ...form,
                  frequency: event.target.value as Frequency,
                })
              }
              className={INPUT_CLASS}
            >
              {FREQUENCIES.map((value) => (
                <option key={value} value={value}>
                  {t(frequencyKeys[value])}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-zinc-800 pt-3">
          <span className="text-sm text-zinc-400">
            {t('habits.reward')}:{' '}
            <strong className="tabular-nums text-zinc-200">+{reward}</strong>
          </span>
          <Button type="submit" disabled={saving}>
            {saving
              ? t('common.saving')
              : editing
                ? t('common.save')
                : t('habits.create')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-zinc-400">
        {label}
      </span>
      {children}
    </label>
  )
}
