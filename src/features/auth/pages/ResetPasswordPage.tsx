import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Skull } from 'lucide-react'
import { updatePassword } from '@/services/authService'
import { useAuth } from '@/features/auth/useAuth'
import { useI18n } from '@/i18n'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { errorMessage } from '@/lib/errors'
import { PASSWORD_MIN_LENGTH, validatePassword } from '@/utils/validation'
import Loading from '@/components/animations/Loading'
import { PasswordField } from '@/components/ui/FormField'

export default function ResetPasswordPage() {
  const { session, loading, passwordRecovery, signOut } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [busy, setBusy] = useState(false)

  // After resetting, end the recovery session so the user signs in with the
  // new password instead of being bounced to the dashboard by /login.
  useEffect(() => {
    if (!success) return undefined
    const timer = window.setTimeout(() => {
      void signOut().finally(() => navigate('/login', { replace: true }))
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [success, navigate, signOut])

  if (loading) return <Loading />

  // Only a session opened from a recovery link may set a password without the
  // current one (signed-in users change it from Settings).
  const canReset = Boolean(session) && passwordRecovery

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    const validation = validatePassword(password)
    if (!validation.valid) {
      setError(t(validation.messageKey ?? 'auth.invalidPassword'))
      return
    }
    if (password !== confirm) {
      setError(t('auth.passwordsMismatch'))
      return
    }

    setBusy(true)
    try {
      const { error: updateError } = await updatePassword(password)
      if (updateError) throw updateError
      setSuccess(true)
    } catch (resetError) {
      setError(errorMessage(resetError, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-ritual-black px-4">
      <div className="w-full max-w-sm rounded-xl border border-zinc-800 bg-zinc-950 p-6">
        <div className="mb-6 flex items-center gap-2">
          <Skull className="text-ritual-accent" aria-hidden="true" />
          <span className="font-display text-lg font-semibold">
            RitualKiller
          </span>
        </div>

        <h1 className="mb-2 font-display text-2xl font-semibold">
          {t('auth.resetTitle')}
        </h1>
        <p className="mb-4 text-sm text-zinc-400">
          {canReset ? t('auth.resetIntro') : t('auth.resetInvalidLink')}
        </p>

        {error && (
          <div className="mb-4">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        {success ? (
          <Alert tone="success">{t('auth.resetSuccess')}</Alert>
        ) : (
          canReset && (
            <form onSubmit={handleSubmit} className="space-y-3" noValidate>
              <PasswordField
                label={t('auth.newPassword')}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={PASSWORD_MIN_LENGTH}
                required
                autoComplete="new-password"
                hint={t('auth.passwordRequirements')}
              />
              <PasswordField
                label={t('auth.confirmPassword')}
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                minLength={PASSWORD_MIN_LENGTH}
                required
                autoComplete="new-password"
              />
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? t('common.saving') : t('auth.updatePassword')}
              </Button>
            </form>
          )
        )}

        <Link
          to="/login"
          className="mt-4 block min-h-11 text-center text-sm text-zinc-400 hover:text-ritual-accent"
        >
          {t('auth.backToLogin')}
        </Link>
      </div>
    </main>
  )
}
