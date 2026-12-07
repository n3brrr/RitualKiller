import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DashboardPage from '@/features/dashboard/pages/DashboardPage'
import { ToastProvider } from '@/components/ui/ToastProvider'
import { I18nProvider } from '@/i18n/I18nProvider'
import { buildCompletionIndex } from '@/utils/analytics'
import type { Ritual, RitualLog } from '@/types'

const state = vi.hoisted(() => ({
  rituals: [] as unknown[],
  logs: [] as unknown[],
}))

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', essence: 640, inventory: [] } }),
}))
vi.mock('@/hooks/useStats', () => ({ useStats: () => ({ stats: undefined }) }))
vi.mock('@/hooks/useRituals', () => ({
  useRituals: () => ({
    rituals: state.rituals,
    logs: state.logs,
    todayDate: new Date(2026, 11, 7),
    completionIndex: buildCompletionIndex(state.logs as RitualLog[]),
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    completeRitual: vi.fn(),
    isPending: () => false,
  }),
}))

function ritual(id: string, title: string): Ritual {
  return {
    id,
    user_id: 'u1',
    title,
    description: '',
    difficulty: 'novice',
    frequency: 'daily',
    streak: 0,
    bestStreak: 4,
    essenceReward: 10,
    created_at: '2026-01-01T00:00:00.000Z',
  }
}

function done(ritualId: string): RitualLog {
  return {
    id: `l-${ritualId}`,
    ritualId,
    user_id: 'u1',
    date: '2026-12-07',
    essence_gained: 10,
    protected: false,
  }
}

function show() {
  return render(
    <I18nProvider>
      <ToastProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </ToastProvider>
    </I18nProvider>,
  )
}

describe('DashboardPage', () => {
  beforeEach(() => {
    window.localStorage.setItem('rk_locale', 'es')
    state.rituals = []
    state.logs = []
  })

  it('shows a single empty state with an action when there are no rituals', () => {
    const { container } = show()
    expect(screen.getByRole('link', { name: 'Nuevo ritual' })).toHaveAttribute(
      'href',
      '/app/habits',
    )
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
    expect(container.textContent).not.toMatch(/0 de 0|0\/0|Faltan/)
  })

  it('says the day is done when nothing is pending', () => {
    state.rituals = [ritual('r1', 'Meditar')]
    state.logs = [done('r1')]
    const { container } = show()
    expect(screen.getByText(/Todo completado/)).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/Falta/)
  })

  it('leads with the pending rituals, before the heatmap', () => {
    state.rituals = [ritual('r1', 'Meditar'), ritual('r2', 'Leer')]
    show()
    expect(
      screen.getByText(/lunes, 7 de diciembre · Faltan 2 rituales hoy/i),
    ).toBeInTheDocument()
    const pending = screen.getByRole('button', { name: 'Completar Meditar' })
    const heatmap = screen.getByRole('heading', { name: /Consistencia/ })
    expect(
      pending.compareDocumentPosition(heatmap) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('shows the best streak once', async () => {
    state.rituals = [ritual('r1', 'Meditar')]
    show()
    expect(await screen.findByText('Cumplido esta semana')).toBeInTheDocument()
    expect(screen.getAllByText('Mejor racha')).toHaveLength(1)
  })
})
