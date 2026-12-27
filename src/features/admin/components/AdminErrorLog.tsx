import { Card } from '@/components/ui/Card'
import { useI18n } from '@/i18n'
import type { AdminErrorLog as ErrorEntry } from '@/services/adminService'
import { formatDateTime } from '@/utils/dates'

/** Latest client errors. */
export function AdminErrorLog({ entries }: { entries: ErrorEntry[] }) {
  const { t, locale } = useI18n()

  return (
    <Card as="section">
      <h2 className="mb-3 text-sm font-semibold text-zinc-300">
        {t('admin.lastErrors')} ({entries.length})
      </h2>
      {entries.length === 0 ? (
        <p className="py-4 text-center text-sm text-zinc-400">
          {t('admin.noErrors')}
        </p>
      ) : (
        <ul className="space-y-2">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="rounded-lg border border-zinc-900 p-3 text-sm"
            >
              <p className="break-words text-zinc-300">{entry.message}</p>
              <p className="mt-1 text-xs text-zinc-400">
                {formatDateTime(entry.createdAt, locale)} ·{' '}
                {t('admin.errorUser')}: <span>{entry.userId ?? '—'}</span>
              </p>
              {(entry.stack || Object.keys(entry.context).length > 0) && (
                <details className="mt-2">
                  <summary className="min-h-11 cursor-pointer text-xs text-zinc-400 hover:text-zinc-200">
                    {t('admin.details')}
                  </summary>
                  <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-sm bg-black p-2 text-xs text-zinc-400">
                    {entry.stack}
                    {Object.keys(entry.context).length > 0 &&
                      `\n${JSON.stringify(entry.context, null, 2)}`}
                  </pre>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
