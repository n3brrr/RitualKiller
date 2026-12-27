import { AlertTriangle, Ban, Check, Trash2, X } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { useI18n } from '@/i18n'
import type { Report } from '@/types'
import { formatDateTime } from '@/utils/dates'
import { isSuspended, type PendingAction } from '../pendingAction'
import { ActionButton } from './ActionButton'

/** Pending reports with their context and the actions a moderator can take. */
export function AdminReports({
  reports,
  currentUserId,
  busy,
  onResolve,
  onAction,
}: {
  reports: Report[]
  currentUserId: string | undefined
  busy: boolean
  onResolve: (id: string, status: 'resolved' | 'dismissed') => void
  onAction: (action: PendingAction) => void
}) {
  const { t, locale } = useI18n()
  const pendingReports = reports.filter((report) => report.status === 'pending')

  return (
    <Card as="section">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-300">
        <AlertTriangle size={16} className="text-zinc-400" aria-hidden="true" />
        {t('admin.reports')} ({pendingReports.length})
      </h2>
      {pendingReports.length === 0 ? (
        <p className="py-4 text-center text-sm text-zinc-400">
          {t('admin.noPendingReports')}
        </p>
      ) : (
        <ul className="space-y-3">
          {pendingReports.map((report) => (
            <li
              key={report.id}
              className="space-y-2 rounded-lg border border-zinc-900 p-3 text-sm"
            >
              <p className="text-zinc-300">
                <strong>{report.reporterName}</strong>: {report.reason}
              </p>
              <p className="text-xs text-zinc-400">
                {report.postId ? t('admin.reportPost') : t('admin.reportUser')}{' '}
                · {t('admin.reportedUser')}: {report.reportedUserName ?? '—'}
                {isSuspended(report.reportedSuspendedUntil) &&
                  ` · ${t('admin.suspended')}`}{' '}
                · {formatDateTime(report.createdAt, locale)}
              </p>
              {report.postId && (
                <blockquote className="whitespace-pre-wrap break-words rounded-lg border-l-2 border-zinc-700 bg-zinc-900/60 p-2 text-zinc-200">
                  {report.postContent ?? t('admin.postRemoved')}
                </blockquote>
              )}
              <div className="flex flex-wrap gap-2">
                <ActionButton
                  tone="accent"
                  onClick={() => onResolve(report.id, 'resolved')}
                  icon={<Check size={16} aria-hidden="true" />}
                  label={t('admin.resolve')}
                  disabled={busy}
                />
                <ActionButton
                  onClick={() => onResolve(report.id, 'dismissed')}
                  icon={<X size={16} aria-hidden="true" />}
                  label={t('admin.dismiss')}
                  disabled={busy}
                />
                {report.postId && report.postContent !== null && (
                  <ActionButton
                    tone="danger"
                    onClick={() => onAction({ kind: 'deletePost', report })}
                    icon={<Trash2 size={16} aria-hidden="true" />}
                    label={t('admin.deletePost')}
                    disabled={busy}
                  />
                )}
                {report.reportedUserId &&
                  report.reportedUserId !== currentUserId && (
                    <ActionButton
                      tone="danger"
                      onClick={() =>
                        onAction({
                          kind: isSuspended(report.reportedSuspendedUntil)
                            ? 'unsuspend'
                            : 'suspend',
                          userId: report.reportedUserId!,
                          name: report.reportedUserName ?? '—',
                          reportId: report.id,
                        })
                      }
                      icon={<Ban size={16} aria-hidden="true" />}
                      label={
                        isSuspended(report.reportedSuspendedUntil)
                          ? t('admin.unsuspend')
                          : t('admin.suspend')
                      }
                      disabled={busy}
                    />
                  )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
