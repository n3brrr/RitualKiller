import type { Ritual } from '@/types'
import { Archive, Check, Flame, History, Pencil } from 'lucide-react'
import { difficultyKeys, frequencyKeys, useI18n } from '@/i18n'
import { DIFFICULTY_STYLES } from '@/data/difficulty'
import { RitualMenu, type RitualMenuAction } from './RitualMenu'

interface RitualCardProps {
  ritual: Ritual
  isDone: boolean
  busy?: boolean
  onToggle: (ritual: Ritual) => void
  onEdit?: (ritual: Ritual) => void
  onDelete: (id: string) => void
  /** Daily rituals whose previous day is still open can be filled in. */
  canMarkYesterday?: boolean
  onMarkYesterday?: (ritual: Ritual) => void
}

export function RitualCard({
  ritual,
  isDone,
  busy = false,
  onToggle,
  onEdit,
  onDelete,
  canMarkYesterday = false,
  onMarkYesterday,
}: RitualCardProps) {
  const { t, tn } = useI18n()

  const actions: RitualMenuAction[] = []
  if (canMarkYesterday && onMarkYesterday) {
    actions.push({
      label: t('habits.markYesterday'),
      icon: <History size={16} aria-hidden="true" />,
      onSelect: () => onMarkYesterday(ritual),
      disabled: busy,
    })
  }
  if (onEdit) {
    actions.push({
      label: t('habits.edit'),
      icon: <Pencil size={16} aria-hidden="true" />,
      onSelect: () => onEdit(ritual),
    })
  }
  actions.push({
    label: t('habits.archive'),
    icon: <Archive size={16} aria-hidden="true" />,
    onSelect: () => onDelete(ritual.id),
  })

  return (
    <article className="flex items-start justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
      <div className="min-w-0 flex-1">
        <h3
          className={`break-words text-base font-semibold ${
            isDone ? 'text-zinc-400 line-through' : 'text-zinc-100'
          }`}
        >
          {ritual.title}
        </h3>

        {ritual.description && (
          <p className="mt-1 line-clamp-2 break-words text-sm text-zinc-400">
            {ritual.description}
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
          {ritual.streak > 1 && (
            <span
              aria-label={tn('habits.streakLabel', ritual.streak)}
              className="inline-flex items-center gap-1 tabular-nums text-orange-400"
            >
              <Flame size={16} aria-hidden="true" />
              {ritual.streak}
            </span>
          )}
          <span className={DIFFICULTY_STYLES[ritual.difficulty]}>
            {t(difficultyKeys[ritual.difficulty])}
          </span>
          <span>{t(frequencyKeys[ritual.frequency])}</span>
          <span className="tabular-nums">
            +{ritual.essenceReward} {t('dashboard.essenceUnit')}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => onToggle(ritual)}
          disabled={busy}
          aria-busy={busy}
          aria-label={t(
            isDone ? 'habits.markUndoneLabel' : 'habits.markDoneLabel',
            { name: ritual.title },
          )}
          aria-pressed={isDone}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-full border-2 transition-colors disabled:cursor-wait disabled:opacity-60 ${
            isDone
              ? 'border-ritual-accent bg-ritual-accent text-black'
              : 'border-zinc-700 text-zinc-400 hover:border-ritual-accent hover:text-ritual-accent'
          }`}
        >
          <Check size={18} aria-hidden="true" />
        </button>
        <RitualMenu
          label={t('habits.moreActions', { name: ritual.title })}
          actions={actions}
        />
      </div>
    </article>
  )
}

export default RitualCard
