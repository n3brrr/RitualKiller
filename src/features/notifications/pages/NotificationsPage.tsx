import { Bell, CheckCheck, Trash2 } from 'lucide-react'
import { useNotifications } from '@/hooks/useNotifications'
import { useI18n } from '@/i18n'
import { useToast } from '@/hooks/useToast'
import { errorMessage } from '@/lib/errors'
import { notificationText } from '@/utils/notificationText'
import { formatDateTime } from '@/utils/dates'
import Loading from '@/components/animations/Loading'
import { ErrorState } from '@/components/ui/ErrorState'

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
      <div className="mx-auto max-w-2xl">
        <ErrorState
          title={t('notifications.errorTitle')}
          message={errorMessage(error, t)}
          onRetry={() => void refetch()}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold sm:text-3xl">
            {t('notifications.title')}
          </h1>
          <p className="text-sm text-zinc-400">
            {tn('notifications.unreadCount', unreadCount)}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void run(() => markAllRead())}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-zinc-800 px-3 text-sm text-zinc-300 hover:border-ritual-accent hover:text-ritual-accent"
          >
            <CheckCheck size={16} aria-hidden="true" />
            {t('notifications.markAll')}
          </button>
        )}
      </header>

      {notifications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-400">
          <Bell
            className="mx-auto mb-3 text-ritual-accent/60"
            size={28}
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
                  ? 'border-zinc-900 bg-zinc-950 opacity-70'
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
                    <h2 className="font-semibold text-white">
                      {notificationText(notification, t).title}
                    </h2>
                  </div>
                  <p className="mt-1 text-sm text-zinc-400">
                    {notificationText(notification, t).message}
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-wider text-zinc-400">
                    {formatDateTime(notification.createdAt, locale)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  {!notification.read && (
                    <button
                      type="button"
                      onClick={() => void run(() => markRead(notification.id))}
                      aria-label={t('notifications.markRead')}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-zinc-400 hover:text-ritual-accent"
                    >
                      <Bell size={16} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void run(() => removeNotification(notification.id))
                    }
                    aria-label={t('notifications.remove')}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-zinc-400 hover:text-red-500"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={isFetching}
            className="inline-flex min-h-11 items-center rounded-lg border border-zinc-700 px-4 text-sm text-zinc-300 transition-colors hover:border-ritual-accent hover:text-ritual-accent disabled:opacity-50"
          >
            {t('notifications.loadMore')}
          </button>
        </div>
      )}
    </div>
  )
}
