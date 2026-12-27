import RitualCard from '@/components/rituals/RitualCard'
import type { Ritual } from '@/types'

export function RitualList({
  title,
  empty,
  rituals,
  isDone,
  isPending,
  onToggle,
  onEdit,
  onDelete,
  canMarkYesterday,
  onMarkYesterday,
}: {
  title: string
  empty: React.ReactNode
  rituals: Ritual[]
  isDone: (ritual: Ritual) => boolean
  isPending: (id: string) => boolean
  onToggle: (ritual: Ritual) => void
  onEdit: (ritual: Ritual) => void
  onDelete: (id: string) => void
  canMarkYesterday: (ritual: Ritual) => boolean
  onMarkYesterday: (ritual: Ritual) => void
}) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold text-white">{title}</h2>
      <div className="space-y-2">
        {rituals.length === 0 && empty && (
          <div className="rounded-xl border border-dashed border-zinc-800 p-4 text-sm text-zinc-400">
            {empty}
          </div>
        )}
        {rituals.map((ritual) => (
          <RitualCard
            key={ritual.id}
            ritual={ritual}
            isDone={isDone(ritual)}
            busy={isPending(ritual.id)}
            onToggle={onToggle}
            onEdit={onEdit}
            onDelete={onDelete}
            canMarkYesterday={canMarkYesterday(ritual)}
            onMarkYesterday={onMarkYesterday}
          />
        ))}
      </div>
    </section>
  )
}
