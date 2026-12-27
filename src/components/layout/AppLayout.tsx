import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/useAuth'
import { useAccountSync } from '@/hooks/useAccountSync'
import { useI18n } from '@/i18n'
import { MobileHeader } from './MobileHeader'
import { MobileMenu } from './MobileMenu'
import { MobileNav } from './MobileNav'
import { navItemsFor } from './navigation'
import { Sidebar } from './Sidebar'

export const AppLayout: React.FC = () => {
  const { user, signOut } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  useAccountSync()

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  if (!user) return null

  const navItems = navItemsFor(user.isAdmin)
  const openMenu = () => setMenuOpen(true)
  const logout = () => {
    void signOut().then(() => navigate('/login', { replace: true }))
  }

  return (
    <div className="min-h-screen bg-ritual-black text-zinc-100 flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-ritual-accent focus:px-4 focus:py-2 focus:font-semibold focus:text-black"
      >
        {t('shell.skipToContent')}
      </a>

      <Sidebar user={user} navItems={navItems} onLogout={logout} />
      <MobileHeader user={user} menuOpen={menuOpen} onOpenMenu={openMenu} />
      <MobileMenu
        open={menuOpen}
        user={user}
        navItems={navItems}
        onClose={() => setMenuOpen(false)}
        onLogout={logout}
      />
      <MobileNav menuOpen={menuOpen} onOpenMenu={openMenu} />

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
