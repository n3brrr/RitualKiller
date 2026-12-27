import { NavLink } from 'react-router-dom'
import { Flame, Menu, Skull, Zap } from 'lucide-react'
import { useRituals } from '@/hooks/useRituals'
import { useI18n } from '@/i18n'
import type { User } from '@/types'
import { isCompletedIn } from '@/utils/analytics'
import { formatNumber } from '@/utils/format'
import { NotificationBell } from './NotificationBell'

/** Mobile top bar: menu, essence, best streak and today's progress. */
export function MobileHeader({
  user,
  menuOpen,
  onOpenMenu,
}: {
  user: User
  menuOpen: boolean
  onOpenMenu: () => void
}) {
  const { t, locale } = useI18n()
  const { rituals, completionIndex, todayDate } = useRituals()
  const bestStreak = Math.max(...rituals.map((ritual) => ritual.bestStreak), 0)
  const doneToday = rituals.filter((ritual) =>
    isCompletedIn(completionIndex, ritual, todayDate),
  ).length

  return (
    <header className="safe-pt fixed inset-x-0 top-0 z-50 flex items-center justify-between border-b border-zinc-900 bg-ritual-dark/95 px-4 py-2 backdrop-blur-sm md:hidden">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label={t('shell.openMenu')}
        aria-expanded={menuOpen}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-zinc-400 hover:text-white"
      >
        <Menu size={18} />
      </button>
      <NavLink
        to="/app/dashboard"
        className="flex min-w-0 flex-col items-center gap-0.5"
      >
        <span className="flex items-center gap-2">
          <Skull className="text-ritual-accent" size={18} />
          <span className="font-display text-sm font-semibold">
            RitualKiller
          </span>
        </span>
        <span className="flex items-center gap-2 tabular-nums text-xs">
          <span
            aria-label={t('shell.essenceLabel', {
              count: formatNumber(user.essence, locale),
            })}
            className="inline-flex items-center gap-1 text-zinc-300"
          >
            <Zap size={16} aria-hidden="true" />
            {formatNumber(user.essence, locale)}
          </span>
          <span
            aria-label={t('shell.streakLabel', { count: bestStreak })}
            className="inline-flex items-center gap-1 text-orange-400"
          >
            <Flame size={16} aria-hidden="true" />
            {bestStreak}
          </span>
          {rituals.length > 0 && (
            <span className="text-zinc-400">
              {t('dashboard.todayCount', {
                done: doneToday,
                total: rituals.length,
              })}
            </span>
          )}
        </span>
      </NavLink>
      <NotificationBell />
    </header>
  )
}
