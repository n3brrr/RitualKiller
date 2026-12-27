import { Calendar, Pencil, Target, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { IconButton } from '@/components/ui/IconButton'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { useI18n } from '@/i18n'
import type { Goal } from '@/types'
import { daysUntil } from '@/utils/dates'

/** One goal with its progress, deadline and linked rituals. */
export function GoalCard({
  goal,
  onEdit,
  onDelete,
}: {
  goal: Goal
  onEdit: (goal: Goal) => void
  onDelete: (goal: Goal) => void
}) {
  const { t, tn, locale } = useI18n()
  const progress = Math.min(goal.progress, goal.target_value)
  const percent = Math.min(
    100,
    Math.round((progress / goal.target_value) * 100),
  )
  const remaining = daysUntil(goal.target_date)
  const targetDate = new Date(
    `${goal.target_date}T00:00:00`,
  ).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  return (
    <Card as="article">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="break-words font-semibold text-white">{goal.title}</h2>
          {goal.description && (
            <p className="mt-1 text-sm text-zinc-400">{goal.description}</p>
          )}
        </div>
        <div className="flex shrink-0">
          <IconButton
            label={t('goals.editLabel', { name: goal.title })}
            onClick={() => onEdit(goal)}
          >
            <Pencil size={16} aria-hidden="true" />
          </IconButton>
          <IconButton
            label={`${t('common.delete')} ${goal.title}`}
            tone="danger"
            onClick={() => onDelete(goal)}
          >
            <Trash2 size={16} aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      <div className="mb-1 flex justify-between text-xs text-zinc-400">
        <span>
          {progress} / {goal.target_value}
        </span>
        <span>{percent}%</span>
      </div>
      <ProgressBar
        label={t('goals.progressLabel', { name: goal.title })}
        value={progress}
        max={goal.target_value}
        className="h-2"
      />

      <div className="mt-3 flex flex-wrap gap-3 text-xs text-zinc-400">
        <span className="inline-flex items-center gap-1">
          <Calendar size={16} aria-hidden="true" /> {targetDate}
        </span>
        <span className={remaining < 0 ? 'text-red-400' : ''}>
          {remaining >= 0
            ? tn('goals.daysLeft', remaining)
            : tn('goals.daysOverdue', Math.abs(remaining))}
        </span>
        <span className="inline-flex items-center gap-1">
          <Target size={16} aria-hidden="true" />{' '}
          {goal.ritual_ids.length === 0
            ? t('goals.ritualsHint')
            : tn('goals.linkedRituals', goal.ritual_ids.length)}
        </span>
      </div>
    </Card>
  )
}
