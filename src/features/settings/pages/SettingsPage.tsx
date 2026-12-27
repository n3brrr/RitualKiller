import { useState } from 'react'
import { useAuth } from '@/features/auth/useAuth'
import { useSettings } from '@/hooks/useSettings'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import Loading from '@/components/animations/Loading'
import { Alert } from '@/components/ui/Alert'
import { ErrorState } from '@/components/ui/ErrorState'
import { AiConsentCard } from '@/components/oracle/AiConsentCard'
import { isAiEnabled } from '@/services/ai'
import { PageHeader } from '@/components/ui/PageHeader'
import { AccountSection } from '../components/AccountSection'
import { DataSection } from '../components/DataSection'
import { PasswordForm } from '../components/PasswordForm'
import { PreferencesSection } from '../components/PreferencesSection'
import { ProfileForm } from '../components/ProfileForm'

/**
 * Each section saves on its own: the profile form with its button, preferences
 * as soon as they change, so nothing is lost or half-saved.
 */
export default function SettingsPage() {
  const { user } = useAuth()
  const { settings, isLoading, error, refetch, updateSettings } = useSettings()
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)

  if (!user) return null
  if (isLoading) return <Loading />

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
      />

      {error && (
        <ErrorState
          title={t('settings.errorTitle')}
          message={errorMessage(error, t)}
          onRetry={() => void refetch()}
        />
      )}

      {user.isDemo ? (
        <Alert tone="info">{t('demo.settings')}</Alert>
      ) : (
        <ProfileForm user={user} busy={busy} setBusy={setBusy} />
      )}
      <PreferencesSection
        user={user}
        settings={settings}
        updateSettings={updateSettings}
      />
      {isAiEnabled() && !user.isDemo && <AiConsentCard />}
      {!user.isDemo && <PasswordForm busy={busy} setBusy={setBusy} />}
      <DataSection user={user} busy={busy} setBusy={setBusy} />
      <AccountSection busy={busy} setBusy={setBusy} />
    </div>
  )
}
