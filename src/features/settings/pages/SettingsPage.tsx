import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, KeyRound, LogOut, Save, Trash2, Upload } from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import { useSettings } from '@/hooks/useSettings'
import { useRituals } from '@/hooks/useRituals'
import { useI18n, type TranslationKey } from '@/i18n'
import { profileService } from '@/services/profileService'
import { changePassword } from '@/services/authService'
import { ritualService } from '@/services/ritualService'
import { AppError, errorMessage } from '@/lib/errors'
import {
  downloadFile,
  exportData,
  exportToCSV,
  importData,
} from '@/utils/exportImport'
import {
  BACKUP_LIMITS,
  PASSWORD_MIN_LENGTH,
  validatePassword,
} from '@/utils/validation'
import { csvLabels } from '@/utils/csvLabels'
import { toDateKey } from '@/utils/dates'
import Loading from '@/components/animations/Loading'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { PasswordField, TextField } from '@/components/ui/FormField'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { AiConsentCard } from '@/components/oracle/AiConsentCard'
import { isAiEnabled } from '@/services/ai'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/hooks/useToast'
import type { Locale } from '@/types'

/** Errors that stay next to the form that caused them. */
type FormError = { form: 'profile' | 'password'; text: string } | null

/**
 * Each section saves on its own: the profile form with its button, preferences
 * as soon as they change, so nothing is lost or half-saved.
 */
export default function SettingsPage() {
  const { user, session, refreshProfile, signOut } = useAuth()
  const {
    settings,
    isLoading,
    error: settingsError,
    refetch: refetchSettings,
    updateSettings,
  } = useSettings()
  const { rituals, archivedRituals, importBackup } = useRituals()
  const { t, locale, setLocale } = useI18n()
  const navigate = useNavigate()
  const toast = useToast()
  const fileInput = useRef<HTMLInputElement>(null)

  const [username, setUsername] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [formError, setFormError] = useState<FormError>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Per-field dependencies so a refetch does not overwrite local edits.
  useEffect(() => {
    if (!user) return
    setUsername(user.username)
    setAvatarUrl(user.avatar_url ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.username, user?.avatar_url])

  if (!user) return null
  if (isLoading) return <Loading />

  const ok = (key: TranslationKey) => toast.success(t(key))
  const fail = (error: unknown) => toast.error(errorMessage(error, t))
  const failForm = (form: 'profile' | 'password', error: unknown) =>
    setFormError({ form, text: errorMessage(error, t) })

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setFormError(null)
    try {
      await profileService.updateProfile(user.id, {
        username,
        avatar_url: avatarUrl.trim() || null,
      })
      await refreshProfile()
      ok('settings.updated')
    } catch (saveError) {
      failForm('profile', saveError)
    } finally {
      setBusy(false)
    }
  }

  const savePreferences = async (
    updates: Parameters<typeof updateSettings>[0],
  ): Promise<void> => {
    try {
      await updateSettings(updates)
      ok('settings.preferencesSaved')
    } catch (preferenceError) {
      fail(preferenceError)
    }
  }

  // The language lives in profiles.locale only.
  const handleLanguage = async (next: Locale) => {
    setLocale(next)
    try {
      await profileService.updateProfile(user.id, { locale: next })
      await refreshProfile()
    } catch (languageError) {
      fail(languageError)
    }
  }

  // Exports read the full history page by page (the UI only keeps a window)
  // and include archived rituals so every log keeps its title.
  const handleExport = async (format: 'json' | 'csv') => {
    toast.show(t('settings.exporting'))
    setBusy(true)
    try {
      const allRituals = [...rituals, ...archivedRituals]
      const allLogs = await ritualService.listAllLogs(user.id)
      const stamp = toDateKey()
      if (format === 'json') {
        downloadFile(
          exportData(allRituals, allLogs),
          `ritualkiller-backup-${stamp}.json`,
          'application/json',
        )
      } else {
        downloadFile(
          exportToCSV(allRituals, allLogs, csvLabels(t)),
          `ritualkiller-backup-${stamp}.csv`,
          'text/csv;charset=utf-8',
        )
      }
    } catch (exportError) {
      fail(exportError)
    } finally {
      setBusy(false)
    }
  }

  const handleImport = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      if (file.size > BACKUP_LIMITS.bytes)
        throw new AppError('settings.backupTooLarge')
      const backup = importData(await file.text())
      if (!backup) throw new AppError('settings.invalidBackup')
      const result = await importBackup(backup)
      toast.show(
        t('settings.importSummary', {
          rituals: result.rituals,
          reused: result.reused,
          logs: result.logs,
          skipped: result.skipped,
        }),
        { tone: 'success', duration: 10000 },
      )
    } catch (importError) {
      fail(importError)
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const handlePassword = async (event: React.FormEvent) => {
    event.preventDefault()
    const validation = validatePassword(newPassword)
    if (!validation.valid) {
      setFormError({
        form: 'password',
        text: t(validation.messageKey ?? 'settings.invalidPassword'),
      })
      return
    }
    const email = session?.user.email
    if (!email) {
      failForm('password', null)
      return
    }

    setBusy(true)
    setFormError(null)
    try {
      const result = await changePassword(email, currentPassword, newPassword)
      if (result.wrongCurrent)
        throw new AppError('settings.wrongCurrentPassword')
      if (result.error) throw result.error
      setCurrentPassword('')
      setNewPassword('')
      ok('settings.passwordUpdated')
    } catch (passwordError) {
      failForm('password', passwordError)
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteAccount = async () => {
    setConfirmDelete(false)
    setBusy(true)
    try {
      await profileService.deleteAccount()
      await signOut()
      navigate('/login', { replace: true })
    } catch (deleteError) {
      fail(deleteError)
      setBusy(false)
    }
  }

  const handleLogout = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
      />

      {settingsError && (
        <ErrorState
          title={t('settings.errorTitle')}
          message={errorMessage(settingsError, t)}
          onRetry={() => void refetchSettings()}
        />
      )}

      <form
        onSubmit={handleSaveProfile}
        className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
      >
        <h2 className="text-sm font-semibold text-zinc-300">
          {t('settings.profile')}
        </h2>
        {formError?.form === 'profile' && (
          <Alert tone="error">{formError.text}</Alert>
        )}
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

      <Card as="section" className="space-y-4">
        <h2 className="text-sm font-semibold text-zinc-300">
          {t('settings.preferences')}
        </h2>
        <fieldset>
          <legend className="mb-2 text-xs font-semibold text-zinc-400">
            {t('settings.language')}
          </legend>
          <div className="flex gap-2">
            {(['es', 'en'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => void handleLanguage(value)}
                aria-pressed={locale === value}
                lang={value}
                className={`min-h-11 flex-1 rounded-lg border text-sm font-semibold ${
                  locale === value
                    ? 'border-ritual-accent bg-ritual-accent/10 text-ritual-accent'
                    : 'border-zinc-800 text-zinc-400'
                }`}
              >
                {value === 'es' ? 'Español' : 'English'}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-zinc-800 px-3">
          <span className="text-sm text-zinc-300">
            {t('settings.notifications')}
          </span>
          <input
            type="checkbox"
            checked={settings?.notificationsEnabled ?? true}
            onChange={(event) =>
              void savePreferences({
                notificationsEnabled: event.target.checked,
              })
            }
            disabled={!settings}
            className="h-5 w-5 accent-ritual-accent"
          />
        </label>

        <TextField
          label={t('settings.reminder')}
          type="time"
          defaultValue={settings?.reminderTime ?? '20:00'}
          key={settings?.reminderTime ?? 'default'}
          disabled={!settings || !settings.notificationsEnabled}
          onBlur={(event) => {
            const value = event.target.value
            if (value && value !== settings?.reminderTime) {
              void savePreferences({ reminderTime: value })
            }
          }}
          hint={
            <>
              {t('settings.reminderHint')}{' '}
              {settings && (
                <span className="text-zinc-300">
                  {t('settings.timezone')}: {settings.timezone}
                </span>
              )}
            </>
          }
        />
      </Card>

      {isAiEnabled() && <AiConsentCard />}

      <form
        onSubmit={handlePassword}
        className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
      >
        <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-300">
          <KeyRound size={16} aria-hidden="true" /> {t('settings.security')}
        </h2>
        {formError?.form === 'password' && (
          <Alert tone="error">{formError.text}</Alert>
        )}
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

      <Card as="section">
        <h2 className="mb-4 text-sm font-semibold text-zinc-300">
          {t('settings.data')}
        </h2>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            variant="secondary"
            onClick={() => void handleExport('json')}
            disabled={busy}
          >
            <Download size={16} aria-hidden="true" /> {t('settings.exportJson')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => void handleExport('csv')}
            disabled={busy}
          >
            <Download size={16} aria-hidden="true" /> {t('settings.exportCsv')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => fileInput.current?.click()}
            disabled={busy}
          >
            <Upload size={16} aria-hidden="true" /> {t('settings.importJson')}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            aria-label={t('settings.importJson')}
            onChange={(event) => void handleImport(event.target.files?.[0])}
            className="sr-only"
            tabIndex={-1}
          />
        </div>
      </Card>

      <section className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
        <h2 className="mb-2 text-sm font-semibold text-red-400">
          {t('settings.deleteData')}
        </h2>
        <p className="mb-4 text-sm text-zinc-400">
          {t('settings.deleteWarning')}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="danger"
            onClick={() => setConfirmDelete(true)}
            disabled={busy}
          >
            <Trash2 size={16} aria-hidden="true" /> {t('settings.deleteData')}
          </Button>
          <Button variant="secondary" onClick={() => void handleLogout()}>
            <LogOut size={16} aria-hidden="true" /> {t('auth.logout')}
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title={t('settings.deleteConfirmTitle')}
        description={
          <>
            {t('settings.deleteWarning')}{' '}
            <strong className="text-red-400">
              {t('settings.deleteIrreversible')}
            </strong>
          </>
        }
        confirmLabel={t('settings.deleteConfirmLabel')}
        destructive
        busy={busy}
        onConfirm={() => void handleDeleteAccount()}
        onClose={() => setConfirmDelete(false)}
      />
    </div>
  )
}
