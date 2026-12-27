import { NavLink } from 'react-router-dom'
import { LogOut, Skull } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { translateRank, useI18n } from '@/i18n'
import type { User } from '@/types'
import { formatNumber } from '@/utils/format'
import { getRank } from '@/utils/rank'
import { NavGroups } from './NavGroups'
import type { NavItem } from './navigation'
import { NotificationBell } from './NotificationBell'

/** Desktop navigation, with the profile and the rank progress. */
export function Sidebar({
  user,
  navItems,
  onLogout,
}: {
  user: User
  navItems: NavItem[]
  onLogout: () => void
}) {
  const { t, locale } = useI18n()
  // The rank follows lifetime essence, so spending in the shop never lowers it.
  const rank = getRank(user.lifetimeEssence)
  const isTopRank = user.lifetimeEssence >= rank.next

  return (
    <aside className="fixed left-0 top-0 z-50 hidden h-full w-64 flex-col border-r border-zinc-900 bg-ritual-dark/95 backdrop-blur-sm md:flex">
      <div className="flex items-center gap-2 p-4">
        <Skull className="h-8 w-8 shrink-0 text-ritual-accent" />
        <span className="min-w-0 flex-1 font-display text-lg font-semibold text-white">
          RitualKiller
        </span>
        <NotificationBell />
      </div>

      <nav
        className="flex-1 space-y-3 overflow-y-auto px-4 pb-2"
        aria-label={t('shell.primaryNav')}
      >
        <NavGroups items={navItems} itemsClassName="space-y-0.5" />
      </nav>

      <div className="border-t border-zinc-900 px-4 py-3">
        <NavLink
          to={`/app/profile/${encodeURIComponent(user.username)}`}
          className="mb-2 flex items-center gap-3 rounded-lg p-1 hover:bg-zinc-900/50"
        >
          <Avatar
            name={user.username}
            url={user.avatar_url ?? null}
            shadow={user.inventory.includes('shadow_amulet')}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <span className="truncate">{user.username}</span>
              {user.isAdmin && (
                <span className="text-xs font-normal text-zinc-400">
                  {t('admin.roleAdmin')}
                </span>
              )}
            </div>
            <div className="text-xs text-zinc-400">
              {translateRank(user.rank, t)}
            </div>
          </div>
        </NavLink>

        <div className="mb-2">
          <div className="mb-1 flex justify-between text-xs tabular-nums text-zinc-400">
            <span>{t('shell.progress')}</span>
            <span>
              {isTopRank
                ? formatNumber(user.lifetimeEssence, locale)
                : `${formatNumber(user.lifetimeEssence, locale)} / ${formatNumber(rank.next, locale)}`}
            </span>
          </div>
          <ProgressBar
            label={t('shell.rankProgress')}
            value={
              isTopRank
                ? rank.next - rank.current
                : user.lifetimeEssence - rank.current
            }
            max={rank.next - rank.current}
          />
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-11 w-full items-center gap-2 px-1 text-xs text-zinc-400 transition-colors hover:text-red-400 md:[@media(pointer:fine)]:min-h-9"
        >
          <LogOut size={16} />
          <span>{t('auth.logout')}</span>
        </button>
      </div>
    </aside>
  )
}
