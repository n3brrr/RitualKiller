import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Calendar, Download, TrendingUp, Target } from 'lucide-react'
import { useRituals } from '@/hooks/useRituals'
import { difficultyKeys, useI18n } from '@/i18n'
import { DIFFICULTY_COLORS } from '@/data/difficulty'
import { errorMessage } from '@/lib/errors'
import {
  buildDailySeries,
  buildDifficultySeries,
  buildWeekdaySeries,
  calculateCompletionRate,
  filterLogsByDays,
} from '@/utils/analytics'
import { downloadFile, exportToCSV } from '@/utils/exportImport'
import { csvLabels } from '@/utils/csvLabels'
import Loading from '@/components/animations/Loading'
import { ErrorState } from '@/components/ui/ErrorState'

const RANGES = [7, 30, 90] as const

export function AdvancedAnalytics() {
  const { rituals, archivedRituals, logs, isLoading, error, refetch } =
    useRituals()
  const { t, tn, locale } = useI18n()
  const [range, setRange] = useState<(typeof RANGES)[number]>(7)

  const filteredLogs = useMemo(
    () => filterLogsByDays(logs, range),
    [logs, range],
  )
  const dailySeries = useMemo(
    () => buildDailySeries(logs, range, new Date(), locale),
    [logs, range, locale],
  )
  const difficultySeries = useMemo(
    () =>
      buildDifficultySeries(
        [...rituals, ...archivedRituals],
        filteredLogs,
        (difficulty) => t(difficultyKeys[difficulty]),
      ),
    [rituals, archivedRituals, filteredLogs, t],
  )
  const weekdaySeries = useMemo(
    () => buildWeekdaySeries(filteredLogs, locale),
    [filteredLogs, locale],
  )
  const completionRate = useMemo(
    () => calculateCompletionRate(rituals, filteredLogs, range),
    [rituals, filteredLogs, range],
  )

  const handleExport = () => {
    const csv = exportToCSV(
      [...rituals, ...archivedRituals],
      filteredLogs,
      csvLabels(t),
    )
    downloadFile(
      csv,
      `ritualkiller-analytics-${range}d.csv`,
      'text/csv;charset=utf-8',
    )
  }

  if (isLoading) return <Loading />
  if (error) {
    return (
      <ErrorState
        title={t('analytics.errorTitle')}
        message={errorMessage(error, t)}
        onRetry={() => void refetch()}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex gap-2"
          role="group"
          aria-label={t('analytics.range')}
        >
          {RANGES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRange(value)}
              aria-pressed={range === value}
              className={`min-h-11 rounded-lg border px-4 text-sm font-semibold ${
                range === value
                  ? 'border-ritual-accent bg-ritual-accent/10 text-ritual-accent'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
              }`}
            >
              {tn('common.days', value)}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-4 text-sm font-semibold text-zinc-300 hover:border-ritual-accent hover:text-ritual-accent"
        >
          <Download size={16} aria-hidden="true" /> {t('analytics.exportCsv')}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <div className="mb-1 flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-400">
            <Target size={14} aria-hidden="true" /> {t('analytics.rate')}
          </div>
          <div className="font-mono text-2xl text-ritual-accent">
            {Math.round(completionRate)}%
          </div>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <div className="mb-1 flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-400">
            <TrendingUp size={14} aria-hidden="true" />{' '}
            {t('analytics.completed')}
          </div>
          <div className="font-mono text-2xl text-white">
            {filteredLogs.length}
          </div>
        </div>
        <div className="col-span-2 rounded-xl border border-zinc-800 bg-zinc-950 p-4 sm:col-span-1">
          <div className="mb-1 flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-400">
            <Calendar size={14} aria-hidden="true" /> {t('analytics.range')}
          </div>
          <div className="font-mono text-2xl text-white">
            {tn('common.days', range)}
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-300">
          {t('analytics.daily')}
        </h2>
        <ChartTable
          title={t('analytics.daily')}
          rows={dailySeries.map((point) => ({
            label: point.label,
            value: point.Completions,
          }))}
        />
        <div className="h-64 w-full" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dailySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="label" stroke="#71717a" fontSize={11} />
              <YAxis allowDecimals={false} stroke="#71717a" fontSize={11} />
              <Tooltip
                contentStyle={{
                  background: '#09090b',
                  border: '1px solid #27272a',
                }}
              />
              <Line
                type="monotone"
                dataKey="Completions"
                name={t('analytics.completed')}
                stroke="#22c55e"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-300">
            {t('analytics.weekday')}
          </h2>
          <ChartTable
            title={t('analytics.weekday')}
            rows={weekdaySeries.map((point) => ({
              label: point.name,
              value: point.Completions,
            }))}
          />
          <div className="h-56 w-full" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekdaySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
                <YAxis allowDecimals={false} stroke="#71717a" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    background: '#09090b',
                    border: '1px solid #27272a',
                  }}
                />
                <Bar
                  dataKey="Completions"
                  name={t('analytics.completed')}
                  fill="#22c55e"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-300">
            {t('analytics.byDifficulty')}
          </h2>
          {difficultySeries.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-400">
              {t('analytics.noData')}
            </p>
          ) : (
            <>
              <ChartTable
                title={t('analytics.byDifficulty')}
                rows={difficultySeries.map((point) => ({
                  label: point.name,
                  value: point.Completions,
                }))}
              />
              <div className="h-56 w-full" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={difficultySeries}
                      dataKey="Completions"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={80}
                      paddingAngle={3}
                    >
                      {difficultySeries.map((entry) => (
                        <Cell
                          key={entry.difficulty}
                          fill={DIFFICULTY_COLORS[entry.difficulty]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: '#09090b',
                        border: '1px solid #27272a',
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}

export default AdvancedAnalytics

/** Screen-reader alternative to a chart: the same numbers as a table. */
function ChartTable({
  title,
  rows,
}: {
  title: string
  rows: Array<{ label: string; value: number }>
}) {
  const { t } = useI18n()
  return (
    <table className="sr-only">
      <caption>{t('analytics.tableCaption', { title })}</caption>
      <thead>
        <tr>
          <th scope="col">{t('analytics.tableLabel')}</th>
          <th scope="col">{t('analytics.completed')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row">{row.label}</th>
            <td>{row.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
