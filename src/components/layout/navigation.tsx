import {
  LayoutDashboard,
  CheckSquare,
  Target,
  ShoppingBag,
  Users,
  Crown,
  ChartColumn,
  ShieldCheck,
  Package,
  Settings,
  Sparkles,
} from 'lucide-react'
import type { TranslationKey } from '@/i18n'
import { isAiEnabled } from '@/services/ai'

type NavGroupID = 'main' | 'circle' | 'record' | 'account'

export interface NavItem {
  to: string
  labelKey: TranslationKey
  icon: React.ReactNode
  group: NavGroupID
}

export const NAV_GROUPS: Array<{ id: NavGroupID; labelKey: TranslationKey }> = [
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

export const MOBILE_QUICK = [
  NAV_ITEMS[0]!,
  NAV_ITEMS[1]!,
  NAV_ITEMS[2]!,
  NAV_ITEMS[3]!,
]

const ADMIN_ITEM: NavItem = {
  to: '/app/admin',
  labelKey: 'nav.admin',
  icon: <ShieldCheck size={18} />,
  group: 'account',
}

/** Main navigation for this person: Oracle needs the AI flag, Admin the role. */
export function navItemsFor(isAdmin: boolean): NavItem[] {
  const items = isAiEnabled()
    ? [...NAV_ITEMS.slice(0, 3), ORACLE_ITEM, ...NAV_ITEMS.slice(3)]
    : NAV_ITEMS
  return isAdmin ? [...items, ADMIN_ITEM] : items
}
