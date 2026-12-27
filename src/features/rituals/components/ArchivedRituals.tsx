import { useState } from 'react'
import { Archive, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useI18n } from '@/i18n'
import type { Ritual } from '@/types'

/** Archived rituals, hidden until asked for, with a button to restore each. */
export function ArchivedRituals({
  rituals,
  onRestore,
}: {
  rituals: Ritual[]
  onRestore: (ritual: Ritual) => void
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)

  if (rituals.length === 0) return null

  return (
    <section>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex min-h-11 items-center gap-2 text-sm text-zinc-400 transition-colors hover:text-white"
      >
        <Archive size={16} aria-hidden="true" />
        {open
          ? t('habits.hideArchived')
          : t('habits.showArchived', { count: rituals.length })}
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          <p className="text-sm text-zinc-400">{t('habits.archivedHint')}</p>
          <h2 className="sr-only">{t('habits.archivedTitle')}</h2>
          {rituals.map((ritual) => (
            <div
              key={ritual.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3"
            >
              <span className="min-w-0 truncate text-zinc-300">
                {ritual.title}
              </span>
              <Button
                variant="secondary"
                onClick={() => onRestore(ritual)}
                aria-label={t('habits.restoreLabel', {
                  name: ritual.title,
                })}
                className="shrink-0"
              >
                <RotateCcw size={16} aria-hidden="true" />
                {t('habits.restore')}
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
