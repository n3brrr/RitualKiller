import { Bell, Check, CheckCheck, Trash2 } from 'lucide-react'
import { useNotifications } from '@/hooks/useNotifications'
import { useI18n } from '@/i18n'
import { useToast } from '@/hooks/useToast'
import { errorMessage } from '@/lib/errors'
import { notificationText } from '@/utils/notificationText'
import { formatDateTime } from '@/utils/dates'
import Loading from '@/components/animations/Loading'
import { ErrorState } from '@/components/ui/ErrorState'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { PageHeader } from '@/components/ui/PageHeader'

export default function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    hasMore,
    loadMore,
    isFetching,
    isLoading,
    error,
    refetch,
    markAllRead,
    markRead,
    removeNotification,
  } = useNotifications()
  const { t, tn, locale } = useI18n()
  const toast = useToast()
  // Quick actions report failures instead of failing silently.
  const run = async (action: () => Promise<unknown>) => {
    try {
      await action()
    } catch (actionError) {
      toast.error(errorMessage(actionError, t))
    }
  }

  if (isLoading) return <Loading />
  if (error) {
    return (
      <ErrorState
        title={t('notifications.errorTitle')}
        message={errorMessage(error, t)}
        onRetry={() => void refetch()}
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('notifications.title')}
        subtitle={tn('notifications.unreadCount', unreadCount)}
        actions={
          unreadCount > 0 && (
            <Button
              variant="secondary"
              onClick={() => void run(() => markAllRead())}
            >
              <CheckCheck size={16} aria-hidden="true" />
              {t('notifications.markAll')}
            </Button>
          )
        }
      />

      {notifications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-400">
          <Bell
            className="mx-auto mb-3 text-zinc-500"
            size={40}
            aria-hidden="true"
          />
          <p>{t('notifications.empty')}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {notifications.map((notification) => (
            <li
              key={notification.id}
              className={`rounded-xl border p-4 ${
                notification.read
                  ? 'border-zinc-800 bg-zinc-950'
                  : 'border-ritual-accent/30 bg-ritual-accent/5'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {!notification.read && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-ritual-accent"
                        aria-hidden="true"
                      />
                    )}
                    <h2
                      className={`font-semibold ${notification.read ? 'text-zinc-400' : 'text-white'}`}
                    >
                      {notificationText(notification, t).title}
                    </h2>
                  </div>
                  <p className="mt-1 text-sm text-zinc-400">
                    {notificationText(notification, t).message}
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">
                    {formatDateTime(notification.createdAt, locale)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  {!notification.read && (
                    <IconButton
                      label={t('notifications.markRead')}
                      onClick={() => void run(() => markRead(notification.id))}
                    >
                      <Check size={16} aria-hidden="true" />
                    </IconButton>
                  )}
                  <IconButton
                    label={t('notifications.remove')}
                    tone="danger"
                    onClick={() =>
                      void run(() => removeNotification(notification.id))
                    }
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </IconButton>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={loadMore} disabled={isFetching}>
            {t('notifications.loadMore')}
          </Button>
        </div>
      )}
    </div>
  )
}
