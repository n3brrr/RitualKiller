import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AiStatus } from '@/services/ai'

let status: AiStatus
const mutateAsync = vi.fn()
const createRitual = vi.fn()
const toast = { success: vi.fn(), error: vi.fn(), show: vi.fn() }

vi.mock('@/hooks/useAi', () => ({
  useAiStatus: () => ({ data: status, isLoading: false, error: null }),
  useSuggestRituals: () => ({ mutateAsync, isPending: false }),
}))
vi.mock('@/hooks/useRituals', () => ({
  useRituals: () => ({
    rituals: [{ title: 'Meditar' }],
    createRitual: (...args: unknown[]) => createRitual(...args),
  }),
}))
vi.mock('@/hooks/useToast', () => ({ useToast: () => toast }))
vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ user: { isAdmin: false, inventory: [] } }),
}))

import OraclePage from '../OraclePage'
import { I18nProvider } from '@/i18n/I18nProvider'

const ready: AiStatus = {
  enabled: true,
  consent: true,
  eligible: true,
  reason: null,
  dailyLimit: 10,
  dailyRemaining: 6,
  features: { suggest_rituals: { limit: 4, remaining: 3 } },
}

function renderPage() {
  return render(
    <MemoryRouter>
      <I18nProvider>
        <OraclePage />
      </I18nProvider>
    </MemoryRouter>,
  )
}

const askButton = () => screen.getByRole('button', { name: /oracle|oráculo/i })

beforeEach(() => {
  status = ready
  mutateAsync.mockReset()
  createRitual.mockReset()
  toast.success.mockReset()
  toast.error.mockReset()
})

describe('OraclePage', () => {
  it('asks consent first when the user has not opted in', () => {
    status = { ...ready, consent: false, eligible: false, reason: 'no_consent' }
    renderPage()
    expect(
      screen.getByRole('link', { name: /ajustes|settings/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('textbox')).toBeDisabled()
  })

  it('disables asking when the feature quota is used up', async () => {
    status = {
      ...ready,
      features: { suggest_rituals: { limit: 4, remaining: 0 } },
    }
    renderPage()
    await userEvent.type(screen.getByRole('textbox'), 'dormir')
    expect(askButton()).toBeDisabled()
  })

  it('sends existing titles, previews the result and creates only the ticked ones', async () => {
    mutateAsync.mockResolvedValue([
      { title: 'Apagar pantallas', description: 'a', difficulty: 'novice' },
      { title: 'Leer', description: 'b', difficulty: 'master' },
    ])
    createRitual.mockResolvedValue(undefined)
    renderPage()
    await userEvent.type(screen.getByRole('textbox'), 'dormir mejor')
    await userEvent.click(askButton())

    expect(mutateAsync).toHaveBeenCalledWith({
      goal: 'dormir mejor',
      existingTitles: ['Meditar'],
      allowMaster: false,
    })
    const boxes = await screen.findAllByRole('checkbox')
    expect(boxes).toHaveLength(2)
    expect(createRitual).not.toHaveBeenCalled()

    await userEvent.click(boxes[0]!) // untick the first
    await userEvent.click(
      screen.getByRole('button', { name: /crear 1|create 1/i }),
    )
    await waitFor(() => expect(createRitual).toHaveBeenCalledTimes(1))
    // master is downgraded because the user has no Binding Contract.
    expect(createRitual).toHaveBeenCalledWith({
      title: 'Leer',
      description: 'b',
      difficulty: 'adept',
      frequency: 'daily',
    })
    expect(toast.success).toHaveBeenCalled()
  })

  it('shows a translated error when the server refuses', async () => {
    const { AppError } = await import('@/lib/errors')
    mutateAsync.mockRejectedValue(new AppError('ai.errorQuota'))
    renderPage()
    await userEvent.type(screen.getByRole('textbox'), 'x')
    await userEvent.click(askButton())
    expect(await screen.findByRole('status')).toHaveTextContent(/límite|limit/i)
  })

  it('says so when nothing new is proposed', async () => {
    mutateAsync.mockResolvedValue([])
    renderPage()
    await userEvent.type(screen.getByRole('textbox'), 'x')
    await userEvent.click(askButton())
    expect(
      await screen.findByText(/no ha encontrado|found no new/i),
    ).toBeInTheDocument()
  })
})
