import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import { useAiStatus, useCoachReport, useSuggestRituals } from '@/hooks/useAi'
import { useRituals } from '@/hooks/useRituals'
import { useToast } from '@/hooks/useToast'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { MAX_GOAL_LENGTH, type RitualSuggestion } from '@/services/ai'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { TextField } from '@/components/ui/FormField'

/**
 * The Oracle: AI-assisted ritual suggestions. The model only proposes; nothing
 * is created until the user ticks items and confirms.
 */
export default function OraclePage() {
  const { t, tn } = useI18n()
  const { user } = useAuth()
  const toast = useToast()
  const { rituals, createRitual } = useRituals()
  const { data: status, isLoading, error: statusError } = useAiStatus()
  const suggest = useSuggestRituals()
  const coach = useCoachReport()

  const [goal, setGoal] = useState('')
  const [suggestions, setSuggestions] = useState<RitualSuggestion[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [message, setMessage] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const canUseMaster =
    Boolean(user?.isAdmin) ||
    Boolean(user?.inventory.includes('binding_contract'))
  const remaining = status?.features.suggest_rituals?.remaining ?? 0
  const canAsk =
    Boolean(status?.eligible) &&
    remaining > 0 &&
    goal.trim().length > 0 &&
    !suggest.isPending

  const report = coach.report
  const focusTitle = rituals.find(
    (ritual) => ritual.id === report?.focusRitualId,
  )?.title
  const coachRemaining = status?.features.weekly_coach?.remaining ?? 0

  async function generateCoach() {
    try {
      await coach.generate.mutateAsync()
    } catch (error) {
      toast.error(errorMessage(error, t))
    }
  }

  async function ask(event: React.FormEvent) {
    event.preventDefault()
    if (!canAsk) return
    setMessage(null)
    try {
      const result = await suggest.mutateAsync({
        goal,
        existingTitles: rituals.map((ritual) => ritual.title).slice(0, 50),
        allowMaster: canUseMaster,
      })
      setSuggestions(result)
      setSelected(new Set(result.map((_, index) => index)))
      if (result.length === 0) setMessage(t('oracle.empty'))
    } catch (error) {
      setSuggestions([])
      setMessage(errorMessage(error, t))
    }
  }

  function toggle(index: number) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  async function createSelected() {
    const chosen = suggestions.filter((_, index) => selected.has(index))
    if (chosen.length === 0 || creating) return
    setCreating(true)
    let created = 0
    try {
      for (const item of chosen) {
        await createRitual({
          title: item.title,
          description: item.description,
          difficulty:
            item.difficulty === 'master' && !canUseMaster
              ? 'adept'
              : item.difficulty,
          frequency: 'daily',
        })
        created += 1
      }
      toast.success(tn('oracle.created', created))
      setSuggestions([])
      setSelected(new Set())
      setGoal('')
    } catch (error) {
      toast.error(errorMessage(error, t))
      if (created > 0) {
        toast.success(tn('oracle.created', created))
        // Keep only what is still missing: a retry must not create duplicates.
        const done = new Set(chosen.slice(0, created))
        const pending = suggestions.filter((item) => !done.has(item))
        setSuggestions(pending)
        setSelected(
          new Set(
            pending.flatMap((item, index) =>
              chosen.includes(item) ? [index] : [],
            ),
          ),
        )
      }
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('oracle.title')} subtitle={t('oracle.subtitle')} />

      {user?.isDemo && <Alert tone="info">{t('demo.oracle')}</Alert>}
      {isLoading && (
        <p className="text-sm text-zinc-400">{t('common.loading')}</p>
      )}
      {statusError && (
        <Alert tone="error">{errorMessage(statusError, t)}</Alert>
      )}

      {status && !status.enabled && (
        <Alert tone="info">{t('ai.errorDisabled')}</Alert>
      )}
      {status?.enabled && !status.consent && (
        <Alert tone="info">
          {t('oracle.needConsent')}{' '}
          <Link to="/app/settings" className="font-semibold underline">
            {t('nav.settings')}
          </Link>
        </Alert>
      )}
      {status?.enabled &&
        status.consent &&
        !status.eligible &&
        status.reason !== 'no_consent' && (
          <Alert tone="info">{t('ai.errorNotEligible')}</Alert>
        )}

      {status?.eligible && (
        <Card className="space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>{t('oracle.usage')}</span>
            <span className="tabular-nums">
              {status.dailyRemaining} / {status.dailyLimit}
            </span>
          </div>
          <ProgressBar
            value={status.dailyLimit - status.dailyRemaining}
            max={Math.max(status.dailyLimit, 1)}
            label={t('oracle.usage')}
          />
          {remaining === 0 && (
            <p className="text-xs text-zinc-400">
              {t('oracle.featureExhausted')}
            </p>
          )}
        </Card>
      )}

      <Card as="section" className="space-y-4">
        <form onSubmit={ask} className="space-y-3">
          <TextField
            label={t('oracle.goalLabel')}
            value={goal}
            maxLength={MAX_GOAL_LENGTH}
            onChange={(event) => setGoal(event.target.value)}
            placeholder={t('oracle.goalPlaceholder')}
            disabled={!status?.eligible}
            hint={t('oracle.goalHint')}
          />
          <Button type="submit" disabled={!canAsk}>
            <Sparkles size={16} aria-hidden="true" />
            {suggest.isPending ? t('oracle.asking') : t('oracle.ask')}
          </Button>
        </form>

        {message && <Alert tone="info">{message}</Alert>}
        <p role="status" className="sr-only">
          {suggestions.length > 0 && tn('oracle.found', suggestions.length)}
        </p>

        {suggestions.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-zinc-300">
              {t('oracle.results')}
            </h2>
            <ul className="space-y-2">
              {suggestions.map((item, index) => (
                <li key={`${item.title}-${index}`}>
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-zinc-800 p-3">
                    <input
                      type="checkbox"
                      checked={selected.has(index)}
                      onChange={() => toggle(index)}
                      className="mt-0.5 h-5 w-5 shrink-0 accent-ritual-accent"
                    />
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-semibold text-white">
                        {item.title}
                      </span>
                      {item.description && (
                        <span className="block break-words text-xs text-zinc-400">
                          {item.description}
                        </span>
                      )}
                      <span className="block text-xs text-zinc-500">
                        {t(`difficulty.${item.difficulty}` as const)}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="text-xs text-zinc-500">{t('oracle.review')}</p>
            <Button
              onClick={() => void createSelected()}
              disabled={selected.size === 0 || creating}
            >
              {creating
                ? t('common.saving')
                : tn('oracle.create', selected.size)}
            </Button>
          </div>
        )}
      </Card>

      {status?.eligible && (
        <Card as="section" className="space-y-3">
          <h2 className="text-sm font-semibold text-zinc-300">
            {t('oracle.coachTitle')}
          </h2>
          {report ? (
            <dl className="space-y-2 text-sm">
              <p className="text-zinc-200">{report.summary}</p>
              {report.win && (
                <div>
                  <dt className="text-xs font-semibold text-zinc-400">
                    {t('oracle.coachWin')}
                  </dt>
                  <dd className="text-zinc-300">{report.win}</dd>
                </div>
              )}
              {report.focus && (
                <div>
                  <dt className="text-xs font-semibold text-zinc-400">
                    {t('oracle.coachFocus')}
                  </dt>
                  <dd className="text-zinc-300">{report.focus}</dd>
                </div>
              )}
              {report.tip && (
                <div>
                  <dt className="text-xs font-semibold text-zinc-400">
                    {t('oracle.coachTip')}
                  </dt>
                  <dd className="text-zinc-300">{report.tip}</dd>
                </div>
              )}
              {focusTitle && (
                <p className="text-xs text-zinc-400">
                  {t('oracle.coachRitual', { title: focusTitle })}
                </p>
              )}
            </dl>
          ) : (
            <>
              <p className="text-xs text-zinc-400">{t('oracle.coachIntro')}</p>
              <Button
                onClick={() => void generateCoach()}
                disabled={
                  coach.generate.isPending ||
                  coach.isLoading ||
                  coachRemaining === 0
                }
              >
                <Sparkles size={16} aria-hidden="true" />
                {coach.generate.isPending
                  ? t('oracle.asking')
                  : t('oracle.coachGenerate')}
              </Button>
            </>
          )}
        </Card>
      )}
    </div>
  )
}
