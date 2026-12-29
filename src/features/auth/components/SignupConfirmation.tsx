import { useEffect, useId, useRef, useState } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useI18n, type TranslationKey } from '@/i18n'
import { errorKey } from '@/lib/errors'
import { resendConfirmation } from '@/services/authService'

/** Supabase Auth sends at most one confirmation per address and minute. */
const RESEND_WAIT_MS = 60_000

/**
 * Replaces the sign-up form until the email is confirmed. Supabase answers the
 * same for an address that already has an account, so the text covers both.
 */
export function SignupConfirmation({
  email,
  onChangeEmail,
  onLogin,
}: {
  email: string
  onChangeEmail: () => void
  onLogin: () => void
}) {
  const { t } = useI18n()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const waitId = useId()
  // Signing up has just sent the first email, so it starts by waiting.
  const [status, setStatus] = useState<'waiting' | 'idle' | 'sending'>(
    'waiting',
  )
  const [resent, setResent] = useState(false)
  const [error, setError] = useState<TranslationKey | null>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  useEffect(() => {
    if (status !== 'waiting') return
    const timer = setTimeout(() => setStatus('idle'), RESEND_WAIT_MS)
    return () => clearTimeout(timer)
  }, [status])

  const handleResend = async () => {
    if (status !== 'idle') return
    setResent(false)
    setError(null)
    setStatus('sending')
    try {
      const { error: resendError } = await resendConfirmation(email)
      if (resendError) throw resendError
      setResent(true)
      setStatus('waiting')
    } catch (resendError) {
      setError(errorKey(resendError))
      setStatus('idle')
    }
  }

  return (
    <Card className="space-y-4 sm:p-6">
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-lg font-semibold text-white outline-none"
      >
        {t('auth.confirmTitle')}
      </h2>
      <p className="break-words text-sm text-zinc-300">
        {t('auth.confirmSent', { email })}
      </p>
      <p className="text-sm text-zinc-400">{t('auth.confirmHelp')}</p>
      {error && <Alert tone="error">{t(error)}</Alert>}
      {resent && <Alert tone="success">{t('auth.confirmResent')}</Alert>}
      <Button
        variant="secondary"
        // Not `disabled`, which would drop the keyboard focus after pressing it.
        className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        aria-disabled={status !== 'idle'}
        aria-describedby={status === 'waiting' ? waitId : undefined}
        onClick={() => void handleResend()}
      >
        {status === 'sending' ? t('common.loading') : t('auth.confirmResend')}
      </Button>
      {status === 'waiting' && (
        <p id={waitId} className="text-xs text-zinc-400">
          {t('auth.confirmWait')}
        </p>
      )}
      <div className="flex flex-col items-center gap-1 text-sm text-zinc-400">
        <button
          type="button"
          onClick={onChangeEmail}
          className="min-h-11 hover:text-white"
        >
          {t('auth.confirmChangeEmail')}
        </button>
        <button
          type="button"
          onClick={onLogin}
          className="min-h-11 hover:text-white"
        >
          {t('auth.hasAccount')}
        </button>
      </div>
    </Card>
  )
}
