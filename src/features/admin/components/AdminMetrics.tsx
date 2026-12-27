import { Card } from '@/components/ui/Card'
import { useI18n } from '@/i18n'
import type { AdminMetrics as Metrics } from '@/types'

export function AdminMetrics({ metrics }: { metrics: Metrics | null }) {
  const { t } = useI18n()
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <Metric label={t('admin.users')} value={metrics?.users ?? 0} />
      <Metric label={t('admin.rituals')} value={metrics?.rituals ?? 0} />
      <Metric
        label={t('admin.completions')}
        value={metrics?.completions ?? 0}
      />
      <Metric label={t('admin.active')} value={metrics?.activeUsers7d ?? 0} />
      <Metric
        label={t('admin.reports')}
        value={metrics?.pendingReports ?? 0}
        danger
      />
    </div>
  )
}

function Metric({
  label,
  value,
  danger = false,
}: {
  label: string
  value: number
  danger?: boolean
}) {
  return (
    <Card>
      <div className="mb-1 text-xs text-zinc-400">{label}</div>
      <div
        className={`tabular-nums text-2xl ${danger && value > 0 ? 'text-red-400' : 'text-white'}`}
      >
        {value}
      </div>
    </Card>
  )
}
