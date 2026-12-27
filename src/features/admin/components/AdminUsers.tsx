import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldCheck,
  ShieldOff,
  Users,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { IconButton } from '@/components/ui/IconButton'
import { Input } from '@/components/ui/Input'
import { useI18n } from '@/i18n'
import { ADMIN_USERS_PAGE } from '@/services/adminService'
import type { AdminUser } from '@/types'
import { formatDateTime } from '@/utils/dates'
import { isSuspended, type PendingAction } from '../pendingAction'
import { ActionButton } from './ActionButton'

/** Searchable, paginated user list with role and suspension actions. */
export function AdminUsers({
  users,
  total,
  fetching,
  search,
  page,
  currentUserId,
  busy,
  onSearch,
  onPage,
  onAction,
}: {
  users: AdminUser[]
  total: number
  fetching: boolean
  search: string
  page: number
  currentUserId: string | undefined
  busy: boolean
  onSearch: (search: string) => void
  onPage: (page: number) => void
  onAction: (action: PendingAction) => void
}) {
  const { t, locale } = useI18n()
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE))

  return (
    <Card as="section">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-300">
          <Users size={16} aria-hidden="true" /> {t('admin.users')} ({total})
        </h2>
        <label className="relative block sm:w-64">
          <span className="sr-only">{t('admin.searchUsers')}</span>
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={t('admin.searchUsers')}
            className="pl-9"
          />
        </label>
      </div>
      <div
        className="overflow-x-auto"
        aria-busy={fetching}
        role="region"
        aria-label={t('admin.users')}
        // A scrollable region must be reachable with the keyboard (WCAG 2.1.1).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
      >
        <table className="w-full min-w-[36rem] text-left text-sm">
          <caption className="sr-only">{t('admin.users')}</caption>
          <thead>
            <tr className="border-b border-zinc-800 text-xs text-zinc-400">
              <th scope="col" className="py-2 pr-3">
                {t('admin.tableUser')}
              </th>
              <th scope="col" className="py-2 pr-3">
                {t('admin.tableEssence')}
              </th>
              <th scope="col" className="py-2 pr-3">
                {t('admin.tableRole')}
              </th>
              <th scope="col" className="py-2">
                {t('admin.tableAction')}
              </th>
            </tr>
          </thead>
          <tbody>
            {users.map((item) => {
              const suspended = isSuspended(item.suspendedUntil)
              const self = item.id === currentUserId
              return (
                <tr
                  key={item.id}
                  className="border-b border-zinc-900 last:border-0"
                >
                  <td className="py-2 pr-3 text-zinc-200">
                    {item.username}
                    {self && (
                      <span className="ml-2 text-xs text-zinc-400">
                        {t('admin.you')}
                      </span>
                    )}
                    {suspended && (
                      <span className="ml-2 text-xs text-red-400">
                        {t('admin.suspendedUntilDate', {
                          date: formatDateTime(item.suspendedUntil!, locale),
                        })}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 tabular-nums text-zinc-200">
                    {item.essence}
                  </td>
                  <td className="py-2 pr-3 text-zinc-400">
                    {item.isAdmin ? t('admin.roleAdmin') : t('admin.roleUser')}
                  </td>
                  <td className="py-2">
                    <div className="flex flex-wrap gap-2">
                      <ActionButton
                        tone={item.isAdmin ? 'danger' : 'accent'}
                        onClick={() =>
                          onAction({
                            kind: item.isAdmin ? 'revoke' : 'grant',
                            user: item,
                          })
                        }
                        icon={
                          item.isAdmin ? (
                            <ShieldOff size={16} aria-hidden="true" />
                          ) : (
                            <ShieldCheck size={16} aria-hidden="true" />
                          )
                        }
                        label={
                          item.isAdmin ? t('admin.revoke') : t('admin.grant')
                        }
                        disabled={self || busy}
                      />
                      {!item.isAdmin && (
                        <ActionButton
                          tone="danger"
                          onClick={() =>
                            onAction({
                              kind: suspended ? 'unsuspend' : 'suspend',
                              userId: item.id,
                              name: item.username,
                              reportId: null,
                            })
                          }
                          icon={<Ban size={16} aria-hidden="true" />}
                          label={
                            suspended
                              ? t('admin.unsuspend')
                              : t('admin.suspend')
                          }
                          disabled={busy}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <nav
        className="mt-3 flex items-center justify-end gap-2 text-xs text-zinc-400"
        aria-label={t('admin.pagination')}
      >
        <IconButton
          label={t('admin.previous')}
          onClick={() => onPage(Math.max(0, page - 1))}
          disabled={page === 0}
          className="border border-zinc-800"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </IconButton>
        <span>
          {page + 1} / {pageCount}
        </span>
        <IconButton
          label={t('admin.next')}
          onClick={() => onPage(Math.min(pageCount - 1, page + 1))}
          disabled={page + 1 >= pageCount}
          className="border border-zinc-800"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </IconButton>
      </nav>
    </Card>
  )
}
