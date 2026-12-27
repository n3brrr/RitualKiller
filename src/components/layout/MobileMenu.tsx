import { NavLink } from 'react-router-dom'
import { LogOut, Shield, X } from 'lucide-react'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { useI18n } from '@/i18n'
import type { User } from '@/types'
import { NavGroups } from './NavGroups'
import type { NavItem } from './navigation'

/** Full navigation in a side dialog, only on mobile. */
export function MobileMenu({
  open,
  user,
  navItems,
  onClose,
  onLogout,
}: {
  open: boolean
  user: User
  navItems: NavItem[]
  onClose: () => void
  onLogout: () => void
}) {
  const { t } = useI18n()
  const menuRef = useFocusTrap<HTMLDivElement>(open, onClose)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[80] md:hidden">
      <button
        type="button"
        aria-label={t('shell.closeMenu')}
        className="absolute inset-0 animate-fade-in bg-black/80 backdrop-blur-xs"
        onClick={onClose}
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
            onClick={onClose}
            aria-label={t('shell.closeMenu')}
            data-autofocus
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-zinc-400"
          >
            <X size={18} />
          </button>
        </div>
        <nav className="space-y-4" aria-label={t('shell.mobileMenu')}>
          <NavGroups
            items={navItems}
            itemsClassName="space-y-1"
            onNavigate={onClose}
          />
        </nav>
        <div className="mt-6 border-t border-zinc-800 pt-4">
          <NavLink
            to={`/app/profile/${encodeURIComponent(user.username)}`}
            onClick={onClose}
            className="flex min-h-11 items-center gap-3 rounded-lg px-4 py-2 text-zinc-400"
          >
            <Shield size={18} /> {user.username}
          </NavLink>
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg px-4 py-2 text-left text-red-400"
          >
            <LogOut size={18} /> {t('auth.logout')}
          </button>
        </div>
      </div>
    </div>
  )
}
