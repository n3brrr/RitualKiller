import { NavLink } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { useI18n } from '@/i18n'
import { MOBILE_QUICK } from './navigation'

/** Mobile bottom bar: four quick links and the full menu. */
export function MobileNav({
  menuOpen,
  onOpenMenu,
}: {
  menuOpen: boolean
  onOpenMenu: () => void
}) {
  const { t } = useI18n()
  return (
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
        onClick={onOpenMenu}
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
  )
}
