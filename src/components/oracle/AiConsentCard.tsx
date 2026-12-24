import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { useAiConsent, useAiStatus } from '@/hooks/useAi'
import { useToast } from '@/hooks/useToast'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'

/** Settings section where the user opts in or out of AI features. */
export function AiConsentCard() {
  const { t, tn } = useI18n()
  const toast = useToast()
  const { data: status, isLoading } = useAiStatus()
  const consent = useAiConsent()
  // Shows the chosen value right away while the server confirms it.
  const [chosen, setChosen] = useState<boolean | null>(null)

  async function toggle(enabled: boolean) {
    setChosen(enabled)
    try {
      await consent.mutateAsync(enabled)
      toast.success(t(enabled ? 'ai.consentOn' : 'ai.consentOff'))
    } catch (error) {
      toast.error(errorMessage(error, t))
    } finally {
      setChosen(null)
    }
  }

  const unavailable = status ? !status.enabled : false
  const checked = chosen ?? status?.consent ?? false

  return (
    <Card as="section" className="space-y-3" aria-labelledby="ai-consent-title">
      <h2
        id="ai-consent-title"
        className="flex items-center gap-2 text-sm font-semibold text-zinc-300"
      >
        <Sparkles size={16} aria-hidden="true" />
        {t('ai.settingsTitle')}
      </h2>
      <p className="text-sm text-zinc-400">{t('ai.consentBody')}</p>
      <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-400">
        <li>{t('ai.consentSent')}</li>
        <li>{t('ai.consentNotSent')}</li>
        <li>{t('ai.consentFreeTier')}</li>
        {status && status.dailyLimit > 0 && (
          <li>{tn('ai.consentLimit', status.dailyLimit)}</li>
        )}
      </ul>
      <label className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-zinc-800 px-3">
        <span className="text-sm text-zinc-300">{t('ai.consentLabel')}</span>
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => void toggle(event.target.checked)}
          // With the AI off, the consent can still be withdrawn.
          disabled={
            isLoading ||
            !status ||
            (unavailable && !checked) ||
            consent.isPending
          }
          className="h-5 w-5 accent-ritual-accent"
        />
      </label>
      {unavailable && (
        <p className="text-xs text-zinc-400">{t('ai.errorDisabled')}</p>
      )}
    </Card>
  )
}
