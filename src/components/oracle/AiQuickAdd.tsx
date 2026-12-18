import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/FormField'
import { useAiStatus, useQuickAdd } from '@/hooks/useAi'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import {
  MAX_QUICK_TEXT_LENGTH,
  isAiEnabled,
  type QuickAddResult,
} from '@/services/ai'

/**
 * Turns one sentence into a ritual and hands it to the form. Nothing is saved:
 * the user reviews the filled form and submits it as usual.
 */
export function AiQuickAdd({
  allowMaster,
  onResult,
}: {
  allowMaster: boolean
  onResult: (result: QuickAddResult) => void
}) {
  const { t } = useI18n()
  const { data: status } = useAiStatus()
  const quickAdd = useQuickAdd()
  const [text, setText] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  if (!isAiEnabled() || !status || !status.enabled) return null
  if (!status.eligible) {
    return (
      <p className="mb-4 text-xs text-zinc-400">
        {t('ai.quickNeedConsent')}{' '}
        <Link to="/app/settings" className="font-semibold underline">
          {t('nav.settings')}
        </Link>
      </p>
    )
  }

  const remaining = status.features.quick_add?.remaining ?? 0
  const canAsk = text.trim().length > 0 && remaining > 0 && !quickAdd.isPending

  async function ask(event: React.FormEvent) {
    event.preventDefault()
    if (!canAsk) return
    setMessage(null)
    try {
      const result = await quickAdd.mutateAsync({ text, allowMaster })
      if (result) {
        onResult(result)
        setText('')
      } else {
        setMessage(t('ai.quickEmpty'))
      }
    } catch (error) {
      setMessage(errorMessage(error, t))
    }
  }

  return (
    <form onSubmit={ask} className="mb-4 space-y-2">
      <TextField
        label={t('ai.quickLabel')}
        value={text}
        maxLength={MAX_QUICK_TEXT_LENGTH}
        onChange={(event) => setText(event.target.value)}
        placeholder={t('ai.quickPlaceholder')}
        error={message}
        hint={remaining > 0 ? t('ai.quickHint') : t('oracle.featureExhausted')}
      />
      <Button type="submit" variant="secondary" disabled={!canAsk}>
        <Sparkles size={16} aria-hidden="true" />
        {quickAdd.isPending ? t('oracle.asking') : t('ai.quickAsk')}
      </Button>
    </form>
  )
}
