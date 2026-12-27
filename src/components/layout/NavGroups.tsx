import { NavLink } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { NAV_GROUPS, type NavItem } from './navigation'

// 36 px rows with a mouse, 44 px wherever the pointer is a finger.
const navClass = ({ isActive }: { isActive: boolean }) =>
  `relative flex min-h-11 items-center gap-3 rounded-lg border px-4 transition-colors md:[@media(pointer:fine)]:min-h-9 ${
    isActive
      ? 'border-ritual-accent/20 bg-ritual-accent/10 text-ritual-accent before:absolute before:left-0 before:top-1/2 before:h-5 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-ritual-accent'
      : 'border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
  }`

/** The grouped links shared by the desktop sidebar and the mobile menu. */
export function NavGroups({
  items: navItems,
  itemsClassName,
  onNavigate,
}: {
  items: NavItem[]
  itemsClassName: string
  onNavigate?: () => void
}) {
  const { t } = useI18n()
  return (
    <>
      {NAV_GROUPS.map((group) => {
        const items = navItems.filter((item) => item.group === group.id)
        if (items.length === 0) return null
        return (
          <div key={group.id}>
            <p className="mb-1 px-4 text-xs font-semibold text-zinc-400">
              {t(group.labelKey)}
            </p>
            <div className={itemsClassName}>
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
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
    </>
  )
}
