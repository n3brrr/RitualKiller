import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useAuth } from '@/features/auth/useAuth'
import { useToast } from '@/hooks/useToast'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { profileService } from '@/services/profileService'

/** Sign out and permanent deletion of the account. */
export function AccountSection({
  busy,
  setBusy,
}: {
  /** One operation at a time across the page. */
  busy: boolean
  setBusy: (busy: boolean) => void
}) {
  const { user, signOut } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const toast = useToast()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const fail = (error: unknown) => toast.error(errorMessage(error, t))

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

  const logoutButton = (
    <Button variant="secondary" onClick={() => void handleLogout()}>
      <LogOut size={16} aria-hidden="true" /> {t('auth.logout')}
    </Button>
  )
  if (user?.isDemo) return logoutButton

  return (
    <>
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
          {logoutButton}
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
    </>
  )
}
