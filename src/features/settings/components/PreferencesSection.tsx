import { TextField } from '@/components/ui/FormField'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/features/auth/useAuth'
import type { useSettings } from '@/hooks/useSettings'
import { useToast } from '@/hooks/useToast'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { profileService } from '@/services/profileService'
import type { Locale, User } from '@/types'

type Settings = ReturnType<typeof useSettings>

/** Language, reminders and their time: each one saves as soon as it changes. */
export function PreferencesSection({
  user,
  settings,
  updateSettings,
}: {
  user: User
  settings: Settings['settings']
  updateSettings: Settings['updateSettings']
}) {
  const { refreshProfile } = useAuth()
  const { t, locale, setLocale } = useI18n()
  const toast = useToast()
  const fail = (error: unknown) => toast.error(errorMessage(error, t))

  const savePreferences = async (
    updates: Parameters<typeof updateSettings>[0],
  ): Promise<void> => {
    try {
      await updateSettings(updates)
      toast.success(t('settings.preferencesSaved'))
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

  return (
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
  )
}
