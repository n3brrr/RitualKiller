import { formatNumber } from '@/utils/format'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Skull,
  LayoutDashboard,
  CheckSquare,
  Target,
  ShoppingBag,
  Users,
  LogOut,
  Shield,
  Crown,
  Zap,
  ChartColumn,
  ShieldCheck,
  Package,
  Settings,
  Sparkles,
  Menu,
  X,
  Flame,
} from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import { translateRank, useI18n, type TranslationKey } from '@/i18n'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { isCompletedIn } from '@/utils/analytics'
import { getRank } from '@/utils/rank'
import { useQueryClient } from '@tanstack/react-query'
import { notificationService } from '@/services/notificationService'
import { settingsService } from '@/services/settingsService'
import { useSettings } from '@/hooks/useSettings'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { useRituals } from '@/hooks/useRituals'
import { NotificationBell } from './NotificationBell'
import { Avatar } from '@/components/ui/Avatar'
import { isAiEnabled } from '@/services/ai'

type NavGroupID = 'main' | 'circle' | 'record' | 'account'

interface NavItem {
  to: string
  labelKey: TranslationKey
  icon: React.ReactNode
  group: NavGroupID
}

const NAV_GROUPS: Array<{ id: NavGroupID; labelKey: TranslationKey }> = [
  { id: 'main', labelKey: 'nav.group.main' },
  { id: 'circle', labelKey: 'nav.group.circle' },
  { id: 'record', labelKey: 'nav.group.record' },
  { id: 'account', labelKey: 'nav.group.account' },
]

const NAV_ITEMS: NavItem[] = [
  {
    to: '/app/dashboard',
    labelKey: 'nav.dashboard',
    icon: <LayoutDashboard size={18} />,
    group: 'main',
  },
  {
    to: '/app/habits',
    labelKey: 'nav.habits',
    icon: <CheckSquare size={18} />,
    group: 'main',
  },
  {
    to: '/app/goals',
    labelKey: 'nav.goals',
    icon: <Target size={18} />,
    group: 'main',
  },
  {
    to: '/app/social',
    labelKey: 'nav.social',
    icon: <Users size={18} />,
    group: 'circle',
  },
  {
    to: '/app/shop',
    labelKey: 'nav.shop',
    icon: <ShoppingBag size={18} />,
    group: 'circle',
  },
  {
    to: '/app/inventory',
    labelKey: 'nav.inventory',
    icon: <Package size={18} />,
    group: 'circle',
  },
  {
    to: '/app/analytics',
    labelKey: 'nav.analytics',
    icon: <ChartColumn size={18} />,
    group: 'record',
  },
  {
    to: '/app/achievements',
    labelKey: 'nav.achievements',
    icon: <Crown size={18} />,
    group: 'record',
  },
  {
    to: '/app/settings',
    labelKey: 'nav.settings',
    icon: <Settings size={18} />,
    group: 'account',
  },
]

/** Only listed when the AI feature flag is on. */
const ORACLE_ITEM: NavItem = {
  to: '/app/oracle',
  labelKey: 'nav.oracle',
  icon: <Sparkles size={18} />,
  group: 'main',
}

const MOBILE_QUICK = [
  NAV_ITEMS[0]!,
  NAV_ITEMS[1]!,
  NAV_ITEMS[2]!,
  NAV_ITEMS[3]!,
]

export const AppLayout: React.FC = () => {
  const { user, signOut } = useAuth()
  const { t, locale, setLocale } = useI18n()
  const { rituals, completionIndex, todayDate } = useRituals()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useFocusTrap<HTMLDivElement>(menuOpen, () =>
    setMenuOpen(false),
  )

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (user && user.locale !== locale) setLocale(user.locale)
  }, [user, user?.locale, locale, setLocale])

  const { settings } = useSettings()
  const queryClient = useQueryClient()
  const userId = user?.id
  const timezone = settings?.timezone

  // Align the stored time zone with the device first, so the reminder and the
  // server's notion of "today" use the user's local day.
  useEffect(() => {
    if (!userId || !timezone) return
    let cancelled = false
    void (async () => {
      try {
        const changed = await settingsService.syncTimezone(userId, timezone)
        if (changed && !cancelled) {
          void queryClient.invalidateQueries({ queryKey: ['settings', userId] })
          void queryClient.invalidateQueries({ queryKey: ['rituals', userId] })
        }
      } catch {
        // Non-blocking: the server keeps using the previous time zone.
      }
      await notificationService.ensureReminder().catch(() => undefined)
      if (!cancelled) {
        void queryClient.invalidateQueries({
          queryKey: ['notifications', userId],
        })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, timezone, queryClient])

  if (!user) return null

  // The rank follows lifetime essence, so spending in the shop never lowers it.
  const rank = getRank(user.lifetimeEssence)
  const isTopRank = user.lifetimeEssence >= rank.next
  const bestStreak = Math.max(...rituals.map((ritual) => ritual.bestStreak), 0)
  const doneToday = rituals.filter((ritual) =>
    isCompletedIn(completionIndex, ritual, todayDate),
  ).length
  const baseItems = isAiEnabled()
    ? [...NAV_ITEMS.slice(0, 3), ORACLE_ITEM, ...NAV_ITEMS.slice(3)]
    : NAV_ITEMS
  const navItems = user.isAdmin
    ? [
        ...baseItems,
        {
          to: '/app/admin',
          labelKey: 'nav.admin' as const,
          icon: <ShieldCheck size={18} />,
          group: 'account' as const,
        },
      ]
    : baseItems

  // 36 px rows with a mouse, 44 px wherever the pointer is a finger.
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `relative flex min-h-11 items-center gap-3 rounded-lg border px-4 transition-colors md:[@media(pointer:fine)]:min-h-9 ${
      isActive
        ? 'border-ritual-accent/20 bg-ritual-accent/10 text-ritual-accent before:absolute before:left-0 before:top-1/2 before:h-5 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-ritual-accent'
        : 'border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
    }`

  const handleLogout = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-ritual-black text-zinc-100 flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-ritual-accent focus:px-4 focus:py-2 focus:font-semibold focus:text-black"
      >
        {t('shell.skipToContent')}
      </a>

      {/* Desktop sidebar */}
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
          {NAV_GROUPS.map((group) => {
            const items = navItems.filter((item) => item.group === group.id)
            if (items.length === 0) return null
            return (
              <div key={group.id}>
                <p className="mb-1 px-4 text-xs font-semibold text-zinc-400">
                  {t(group.labelKey)}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <NavLink key={item.to} to={item.to} className={navClass}>
                      {item.icon}
                      <span>{t(item.labelKey)}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            )
          })}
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
            onClick={() => void handleLogout()}
            className="flex min-h-11 w-full items-center gap-2 px-1 text-xs text-zinc-400 transition-colors hover:text-red-400 md:[@media(pointer:fine)]:min-h-9"
          >
            <LogOut size={16} />
            <span>{t('auth.logout')}</span>
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="safe-pt fixed inset-x-0 top-0 z-50 flex items-center justify-between border-b border-zinc-900 bg-ritual-dark/95 px-4 py-2 backdrop-blur-sm md:hidden">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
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

      {/* Mobile menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-[80] md:hidden">
          <button
            type="button"
            aria-label={t('shell.closeMenu')}
            className="absolute inset-0 animate-fade-in bg-black/80 backdrop-blur-xs"
            onClick={() => setMenuOpen(false)}
          />
          <div
            ref={menuRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('shell.menu')}
            tabIndex={-1}
            className="safe-pt absolute inset-y-0 left-0 w-[min(20rem,85vw)] animate-slide-in-left overflow-y-auto border-r border-zinc-800 bg-ritual-dark p-4 outline-hidden"
          >
            <div className="mb-6 flex items-center justify-between">
              <span className="font-semibold">{t('shell.menu')}</span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={t('shell.closeMenu')}
                data-autofocus
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-zinc-400"
              >
                <X size={18} />
              </button>
            </div>
            <nav className="space-y-4" aria-label={t('shell.mobileMenu')}>
              {NAV_GROUPS.map((group) => {
                const items = navItems.filter((item) => item.group === group.id)
                if (items.length === 0) return null
                return (
                  <div key={group.id}>
                    <p className="mb-1 px-4 text-xs font-semibold text-zinc-400">
                      {t(group.labelKey)}
                    </p>
                    <div className="space-y-1">
                      {items.map((item) => (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => setMenuOpen(false)}
                          className={navClass}
                        >
                          {item.icon}
                          <span>{t(item.labelKey)}</span>
                        </NavLink>
                      ))}
                    </div>
                  </div>
                )
              })}
            </nav>
            <div className="mt-6 border-t border-zinc-800 pt-4">
              <NavLink
                to={`/app/profile/${encodeURIComponent(user.username)}`}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-11 items-center gap-3 rounded-lg px-4 py-2 text-zinc-400"
              >
                <Shield size={18} /> {user.username}
              </NavLink>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-4 py-2 text-left text-red-400"
              >
                <LogOut size={18} /> {t('auth.logout')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom nav */}
      <nav
        className="safe-pb fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-zinc-900 bg-ritual-dark/95 px-2 pt-1 backdrop-blur-sm md:hidden"
        aria-label={t('shell.quickLinks')}
      >
        {MOBILE_QUICK.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            aria-label={t(item.labelKey)}
            className={({ isActive }) =>
              `flex min-h-12 min-w-12 flex-col items-center justify-center gap-0.5 rounded-lg ${
                isActive ? 'text-ritual-accent' : 'text-zinc-400'
              }`
            }
          >
            {item.icon}
            <span className="text-xs">{t(item.labelKey)}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label={t('nav.more')}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          className={`flex min-h-12 min-w-12 flex-col items-center justify-center gap-0.5 rounded-lg ${
            menuOpen ? 'text-ritual-accent' : 'text-zinc-400'
          }`}
        >
          <Menu size={18} />
          <span className="text-xs">{t('nav.more')}</span>
        </button>
      </nav>

      <main
        id="main-content"
        className="min-w-0 flex-1 px-4 pb-28 pt-20 sm:px-6 md:ml-64 md:px-8 md:pb-10 md:pt-8"
      >
        <div className="mx-auto w-full max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
