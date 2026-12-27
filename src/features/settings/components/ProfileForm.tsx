import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/FormField'
import { useAuth } from '@/features/auth/useAuth'
import { useToast } from '@/hooks/useToast'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { profileService } from '@/services/profileService'
import type { User } from '@/types'

export function ProfileForm({
  user,
  busy,
  setBusy,
}: {
  user: User
  /** One operation at a time across the page. */
  busy: boolean
  setBusy: (busy: boolean) => void
}) {
  const { refreshProfile } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const [username, setUsername] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [error, setError] = useState<string | null>(null)

  // Per-field dependencies so a refetch does not overwrite local edits.
  useEffect(() => {
    setUsername(user.username)
    setAvatarUrl(user.avatar_url ?? '')
  }, [user.id, user.username, user.avatar_url])

  const fail = (failure: unknown) => setError(errorMessage(failure, t))

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await profileService.updateProfile(user.id, {
        username,
        avatar_url: avatarUrl.trim() || null,
      })
      await refreshProfile()
      toast.success(t('settings.updated'))
    } catch (saveError) {
      fail(saveError)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={handleSaveProfile}
      className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
    >
      <h2 className="text-sm font-semibold text-zinc-300">
        {t('settings.profile')}
      </h2>
      {error && <Alert tone="error">{error}</Alert>}
      <TextField
        label={t('auth.usernameLabel')}
        type="text"
        value={username}
        onChange={(event) => setUsername(event.target.value)}
        maxLength={30}
        required
        autoComplete="username"
      />
      <TextField
        label={t('settings.avatar')}
        type="url"
        value={avatarUrl}
        onChange={(event) => setAvatarUrl(event.target.value)}
        maxLength={500}
        placeholder="https://..."
        inputMode="url"
      />
      <Button type="submit" disabled={busy} className="w-full sm:w-auto">
        <Save size={16} aria-hidden="true" />
        {busy ? t('common.saving') : t('settings.saveProfile')}
      </Button>
    </form>
  )
}
