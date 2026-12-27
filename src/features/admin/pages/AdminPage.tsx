import { useState } from 'react'
import { useAdmin } from '@/hooks/useAdmin'
import { useAuth } from '@/features/auth/useAuth'
import { useI18n } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { AdminAiPanel } from '../components/AdminAiPanel'
import { AdminErrorLog } from '../components/AdminErrorLog'
import { AdminMetrics } from '../components/AdminMetrics'
import { AdminModerationLog } from '../components/AdminModerationLog'
import { AdminReports } from '../components/AdminReports'
import { AdminUsers } from '../components/AdminUsers'
import { describeAction, type PendingAction } from '../pendingAction'
import Loading from '@/components/animations/Loading'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'

const SUSPENSION_DAYS = 7

export default function AdminPage() {
  const { user } = useAuth()
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const {
    metrics,
    users,
    usersTotal,
    usersFetching,
    reports,
    errorLogs,
    moderationLog,
    isLoading,
    error,
    refetch,
    resolveReport,
    setAdmin,
    deletePost,
    suspendUser,
  } = useAdmin(search, page)
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (isLoading) return <Loading />

  const run = async (action: () => Promise<unknown>) => {
    setActionError(null)
    setBusy(true)
    try {
      await action()
    } catch (failure) {
      setActionError(errorMessage(failure, t))
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  const confirmPending = () => {
    if (!pending) return
    switch (pending.kind) {
      case 'grant':
      case 'revoke':
        void run(() =>
          setAdmin({
            userId: pending.user.id,
            isAdmin: pending.kind === 'grant',
          }),
        )
        break
      case 'deletePost':
        if (pending.report.postId) {
          const postId = pending.report.postId
          void run(() => deletePost({ postId, reportId: pending.report.id }))
        }
        break
      case 'suspend':
      case 'unsuspend':
        void run(() =>
          suspendUser({
            userId: pending.userId,
            days: pending.kind === 'suspend' ? SUSPENSION_DAYS : 0,
            reportId: pending.reportId,
          }),
        )
        break
    }
  }

  const dialog = pending ? describeAction(pending) : null

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.title')} subtitle={t('admin.subtitle')} />

      {(error || actionError) && (
        <Alert tone="error">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {error && !actionError && (
                <strong className="mr-2">{t('admin.errorTitle')}</strong>
              )}
              {actionError ?? errorMessage(error, t)}
            </span>
            {error && (
              <Button
                variant="secondary"
                onClick={refetch}
                className="shrink-0"
              >
                {t('common.retry')}
              </Button>
            )}
          </div>
        </Alert>
      )}

      <AdminMetrics metrics={metrics} />

      <AdminReports
        reports={reports}
        currentUserId={user?.id}
        busy={busy}
        onResolve={(id, status) =>
          void run(() => resolveReport({ id, status }))
        }
        onAction={setPending}
      />

      <AdminUsers
        users={users}
        total={usersTotal}
        fetching={usersFetching}
        search={search}
        page={page}
        currentUserId={user?.id}
        busy={busy}
        onSearch={(value) => {
          setSearch(value)
          setPage(0)
        }}
        onPage={setPage}
        onAction={setPending}
      />

      <AdminAiPanel />
      <AdminModerationLog entries={moderationLog} />
      <AdminErrorLog entries={errorLogs} />

      <ConfirmDialog
        open={Boolean(dialog)}
        title={dialog ? t(dialog.title) : ''}
        description={dialog && t(dialog.prompt, { name: dialog.name })}
        confirmLabel={t(dialog?.label ?? 'common.confirm')}
        destructive={pending?.kind !== 'unsuspend'}
        busy={busy}
        onConfirm={confirmPending}
        onClose={() => setPending(null)}
      />
    </div>
  )
}
