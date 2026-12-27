import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { PasswordField } from '@/components/ui/FormField'
import { useAuth } from '@/features/auth/useAuth'
import { useToast } from '@/hooks/useToast'
import { useI18n } from '@/i18n'
import { AppError, errorMessage } from '@/lib/errors'
import { changePassword } from '@/services/authService'
import { PASSWORD_MIN_LENGTH, validatePassword } from '@/utils/validation'

export function PasswordForm({
  busy,
  setBusy,
}: {
  /** One operation at a time across the page. */
  busy: boolean
  setBusy: (busy: boolean) => void
}) {
  const { session } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const fail = (failure: unknown) => setError(errorMessage(failure, t))

  const handlePassword = async (event: React.FormEvent) => {
    event.preventDefault()
    const validation = validatePassword(newPassword)
    if (!validation.valid) {
      setError(t(validation.messageKey ?? 'settings.invalidPassword'))
      return
    }
    const email = session?.user.email
    if (!email) {
      fail(null)
      return
    }

    setBusy(true)
    setError(null)
    try {
      const result = await changePassword(email, currentPassword, newPassword)
      if (result.wrongCurrent)
        throw new AppError('settings.wrongCurrentPassword')
      if (result.error) throw result.error
      setCurrentPassword('')
      setNewPassword('')
      toast.success(t('settings.passwordUpdated'))
    } catch (passwordError) {
      fail(passwordError)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={handlePassword}
      className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
    >
      <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-300">
        <KeyRound size={16} aria-hidden="true" /> {t('settings.security')}
      </h2>
      {error && <Alert tone="error">{error}</Alert>}
      {/* Hidden username helps password managers update the right entry. */}
      <input
        type="text"
        name="username"
        autoComplete="username"
        value={session?.user.email ?? ''}
        readOnly
        hidden
      />
      <PasswordField
        label={t('settings.currentPassword')}
        value={currentPassword}
        onChange={(event) => setCurrentPassword(event.target.value)}
        required
        autoComplete="current-password"
      />
      <PasswordField
        label={t('auth.newPassword')}
        value={newPassword}
        onChange={(event) => setNewPassword(event.target.value)}
        minLength={PASSWORD_MIN_LENGTH}
        required
        autoComplete="new-password"
        hint={t('settings.newPasswordHint')}
      />
      <Button
        type="submit"
        variant="secondary"
        disabled={busy || !currentPassword || !newPassword}
      >
        {t('auth.updatePassword')}
      </Button>
    </form>
  )
}
