import { formatNumber } from '@/utils/format'
import { Flame } from 'lucide-react'
import type { Ritual, RitualLog } from '@/types'
import { Card } from '@/components/ui/Card'
import { useStats } from '@/hooks/useStats'
import { useI18n } from '@/i18n'
import { calculateCompletionRate } from '@/utils/analytics'

interface ProductivityMetricsProps {
  rituals: Ritual[]
  logs: RitualLog[]
  essence: number
}

/** The four figures of the dashboard; the detail lives in Analytics. */
export function ProductivityMetrics({
  rituals,
  logs,
  essence,
}: ProductivityMetricsProps) {
  const { t, locale } = useI18n()
  // Totals come from the server: the client only holds a window of history.
  const { stats } = useStats()
  const bestStreak = Math.max(
    stats?.best_streak ?? 0,
    ...rituals.map((ritual) => ritual.bestStreak),
    0,
  )
  // Opportunities depend on each ritual's frequency and creation date.
  const week = Math.round(calculateCompletionRate(rituals, logs, 7))

  const cards = [
    {
      label: t('dashboard.bestStreak'),
      value: formatNumber(bestStreak, locale),
      icon: <Flame size={18} className="text-orange-400" aria-hidden="true" />,
    },
    { label: t('dashboard.essence'), value: formatNumber(essence, locale) },
    { label: t('productivity.weekly'), value: `${week}%` },
    { label: t('dashboard.active'), value: rituals.length },
  ]

  return (
    <section
      aria-label={t('productivity.label')}
      className="grid grid-cols-2 gap-3 md:grid-cols-4"
    >
      {cards.map((card) => (
        <Card key={card.label}>
          <div className="mb-1 text-xs text-zinc-400">{card.label}</div>
          <div className="flex items-center gap-2 text-2xl tabular-nums text-white">
            {card.value}
            {card.icon}
          </div>
        </Card>
      ))}
    </section>
  )
}

export default ProductivityMetrics
