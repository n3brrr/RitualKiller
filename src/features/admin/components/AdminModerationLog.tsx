import { Card } from '@/components/ui/Card'
import { useI18n } from '@/i18n'
import type { ModerationEntry } from '@/services/adminService'
import { formatDateTime } from '@/utils/dates'

/** Latest moderation actions. */
export function AdminModerationLog({
  entries,
}: {
  entries: ModerationEntry[]
}) {
  const { t, locale } = useI18n()

  return (
    <Card as="section">
      <h2 className="mb-3 text-sm font-semibold text-zinc-300">
        {t('admin.moderationLog')} ({entries.length})
      </h2>
      {entries.length === 0 ? (
        <p className="py-4 text-center text-sm text-zinc-400">
          {t('admin.moderationEmpty')}
        </p>
      ) : (
        <ul className="space-y-2">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="rounded-lg border border-zinc-900 p-3 text-sm text-zinc-300"
            >
              <p>
                {t(`admin.moderationAction.${entry.action}`)}
                {entry.targetName && (
                  <>
                    {' · '}
                    {t('admin.moderationTarget')}{' '}
                    <span>{entry.targetName}</span>
                  </>
                )}
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                {formatDateTime(entry.createdAt, locale)} ·{' '}
                {t('admin.moderationBy')} <span>{entry.adminName ?? '—'}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
