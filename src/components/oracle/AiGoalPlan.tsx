import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/FormField'
import { usePlanGoal, useAiStatus } from '@/hooks/useAi'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { MAX_GOAL_LENGTH, isAiEnabled, type GoalPlan } from '@/services/ai'

/**
 * Proposes a measurable goal with new rituals. Applying the plan (an explicit
 * click) is delegated to the page, which still asks the user to save the goal.
 */
export function AiGoalPlan({
  existingTitles,
  allowMaster,
  onApply,
}: {
  existingTitles: string[]
  allowMaster: boolean
  onApply: (plan: GoalPlan) => Promise<void>
}) {
  const { t, tn } = useI18n()
  const { data: status } = useAiStatus()
  const planGoal = usePlanGoal()
  const [intent, setIntent] = useState('')
  const [plan, setPlan] = useState<GoalPlan | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [applying, setApplying] = useState(false)

  if (!isAiEnabled() || !status || !status.enabled) return null
  if (!status.eligible) {
    return (
      <p className="text-xs text-zinc-400">
        {t('ai.quickNeedConsent')}{' '}
        <Link to="/app/settings" className="font-semibold underline">
          {t('nav.settings')}
        </Link>
      </p>
    )
  }

  const remaining = status.features.goal_plan?.remaining ?? 0
  const canAsk =
    intent.trim().length > 0 && remaining > 0 && !planGoal.isPending

  async function ask() {
    if (!canAsk) return
    setMessage(null)
    setPlan(null)
    try {
      const result = await planGoal.mutateAsync({
        intent,
        existingTitles,
        allowMaster,
      })
      if (result) setPlan(result)
      else setMessage(t('ai.planEmpty'))
    } catch (error) {
      setMessage(errorMessage(error, t))
    }
  }

  async function apply() {
    if (!plan || applying) return
    setApplying(true)
    try {
      await onApply(plan)
      setPlan(null)
      setIntent('')
    } catch (error) {
      setMessage(errorMessage(error, t))
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-zinc-800 p-3">
      {/* Not a <form>: this component lives inside the goal form. */}
      <div className="space-y-2">
        <TextField
          label={t('ai.planLabel')}
          value={intent}
          maxLength={MAX_GOAL_LENGTH}
          onChange={(event) => setIntent(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              void ask()
            }
          }}
          placeholder={t('ai.planPlaceholder')}
          hint={remaining > 0 ? t('ai.planHint') : t('oracle.featureExhausted')}
        />
        <Button
          variant="secondary"
          onClick={() => void ask()}
          disabled={!canAsk}
        >
          <Sparkles size={16} aria-hidden="true" />
          {planGoal.isPending ? t('oracle.asking') : t('ai.planAsk')}
        </Button>
      </div>
      {message && <Alert tone="info">{message}</Alert>}
      <p role="status" className="sr-only">
        {plan && t('ai.planReady', { title: plan.title })}
      </p>
      {plan && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-white">{plan.title}</h3>
          {plan.description && (
            <p className="text-xs text-zinc-400">{plan.description}</p>
          )}
          <p className="text-xs text-zinc-300">
            {t('ai.planSummary', {
              count: plan.targetValue,
              days: plan.days,
            })}
          </p>
          <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-300">
            {plan.rituals.map((ritual) => (
              <li key={ritual.title}>{ritual.title}</li>
            ))}
          </ul>
          <p className="text-xs text-zinc-500">
            {tn('ai.planApplyNote', plan.rituals.length)}
          </p>
          <Button onClick={() => void apply()} disabled={applying}>
            {applying ? t('common.saving') : t('ai.planApply')}
          </Button>
        </div>
      )}
    </div>
  )
}
