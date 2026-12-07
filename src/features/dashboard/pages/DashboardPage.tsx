import { Suspense } from 'react'
import { Link } from 'react-router-dom'
import { Check, CheckSquare, Plus } from 'lucide-react'
import { lazyWithRetry } from '@/lib/lazyWithRetry'
import { Heatmap } from '@/components/Heatmap'
import Loading from '@/components/animations/Loading'
import { buttonClass } from '@/components/ui/buttonClass'
import { Card } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { useAuth } from '@/features/auth/useAuth'
import { useRituals } from '@/hooks/useRituals'
import { useToast } from '@/hooks/useToast'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { isCompletedIn } from '@/utils/analytics'
import { completionReasonKey } from '@/utils/ritualMessages'

const RitualCalendar = lazyWithRetry(
  () => import('@/components/calendar/RitualCalendar'),
)
const ProductivityMetrics = lazyWithRetry(
  () => import('@/components/productivity/ProductivityMetrics'),
)

/** Leads with what is left to do today; history and totals come after. */
export default function DashboardPage() {
  const { user } = useAuth()
  const {
    rituals,
    logs,
    todayDate,
    completionIndex,
    isLoading,
    error,
    refetch,
    completeRitual,
    isPending,
  } = useRituals()
  const { t, tn, locale } = useI18n()
  const toast = useToast()

  if (isLoading) return <Loading />

  if (!user) return null

  if (error) {
    return (
      <ErrorState
        title={t('dashboard.errorTitle')}
        message={errorMessage(error, t)}
        onRetry={() => void refetch()}
      />
    )
  }

  const pendingRituals = rituals.filter(
    (ritual) => !isCompletedIn(completionIndex, ritual, todayDate),
  )
  const completedCount = rituals.length - pendingRituals.length

  // Completing from the dashboard reports the reward (undo lives in Rituals).
  const handleComplete = async (ritualId: string) => {
    try {
      const result = await completeRitual(ritualId)
      if (result.success) {
        toast.success(
          t('habits.completedToast', { essence: result.essence_gained ?? 0 }),
        )
      } else {
        toast.error(t(completionReasonKey(result.reason)))
      }
    } catch (completeError) {
      toast.error(errorMessage(completeError, t))
    }
  }

  const longDate = todayDate.toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  const date = longDate.charAt(0).toUpperCase() + longDate.slice(1)
  const subtitle =
    pendingRituals.length > 0
      ? t('dashboard.summary', {
          date,
          remaining: tn('dashboard.remaining', pendingRituals.length),
        })
      : date

  const heatmap = (
    <Card as="section">
      <h2 className="mb-4 text-sm font-semibold text-zinc-300">
        {t('dashboard.consistency')}
      </h2>
      <Heatmap logs={logs} />
    </Card>
  )

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader title={t('dashboard.title')} subtitle={subtitle} />

      {rituals.length === 0 ? (
        <>
          <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-400">
            <CheckSquare
              size={40}
              className="mx-auto mb-3 text-zinc-500"
              aria-hidden="true"
            />
            <p>{t('dashboard.noRituals')}</p>
            <Link to="/app/habits" className={buttonClass('primary', 'mt-4')}>
              <Plus size={16} aria-hidden="true" /> {t('habits.new')}
            </Link>
          </div>
          {/* Archived rituals leave a history worth showing. */}
          {logs.length > 0 && heatmap}
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card as="section" className="xl:col-span-2">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h2 className="text-sm font-semibold text-zinc-300">
                  {t('dashboard.pending')}
                </h2>
                <span className="text-xs tabular-nums text-zinc-400">
                  {t('dashboard.doneOf', {
                    done: completedCount,
                    total: rituals.length,
                  })}
                </span>
              </div>
              <ProgressBar
                label={t('dashboard.todayProgress')}
                value={completedCount}
                max={rituals.length}
              />

              {pendingRituals.length === 0 ? (
                <div className="flex min-h-32 flex-col items-center justify-center text-center text-sm text-zinc-400">
                  <Check
                    size={40}
                    className="mb-2 text-ritual-accent"
                    aria-hidden="true"
                  />
                  {t('dashboard.allDone')}
                </div>
              ) : (
                <ul className="mt-2 divide-y divide-zinc-900">
                  {pendingRituals.map((ritual) => (
                    <li
                      key={ritual.id}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-zinc-100">
                          {ritual.title}
                        </div>
                        <div className="text-xs tabular-nums text-zinc-400">
                          +{ritual.essenceReward} {t('dashboard.essenceUnit')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleComplete(ritual.id)}
                        disabled={isPending(ritual.id)}
                        aria-busy={isPending(ritual.id)}
                        aria-label={t('habits.markDoneLabel', {
                          name: ritual.title,
                        })}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-zinc-700 text-zinc-400 transition-colors hover:border-ritual-accent hover:text-ritual-accent disabled:opacity-50"
                      >
                        <Check size={18} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <Suspense fallback={<Loading />}>
                <RitualCalendar rituals={rituals} logs={logs} />
              </Suspense>
            </Card>
          </div>

          {heatmap}

          <Suspense fallback={<Loading />}>
            <ProductivityMetrics
              rituals={rituals}
              logs={logs}
              essence={user.essence}
            />
          </Suspense>
        </>
      )}
    </div>
  )
}
