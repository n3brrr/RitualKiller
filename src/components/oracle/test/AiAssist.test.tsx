import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AiStatus } from '@/services/ai'

let status: AiStatus | undefined
const quickMutate = vi.fn()
const planMutate = vi.fn()

vi.mock('@/services/ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/ai')>()),
  isAiEnabled: () => true,
}))
vi.mock('@/hooks/useAi', () => ({
  useAiStatus: () => ({ data: status }),
  useQuickAdd: () => ({ mutateAsync: quickMutate, isPending: false }),
  usePlanGoal: () => ({ mutateAsync: planMutate, isPending: false }),
}))

import { AiQuickAdd } from '../AiQuickAdd'
import { AiGoalPlan } from '../AiGoalPlan'
import { I18nProvider } from '@/i18n/I18nProvider'

const ready: AiStatus = {
  enabled: true,
  consent: true,
  eligible: true,
  reason: null,
  dailyLimit: 10,
  dailyRemaining: 9,
  features: {
    quick_add: { limit: 8, remaining: 8 },
    goal_plan: { limit: 2, remaining: 2 },
  },
}

const wrap = (node: React.ReactNode) =>
  render(
    <MemoryRouter>
      <I18nProvider>{node}</I18nProvider>
    </MemoryRouter>,
  )

beforeEach(() => {
  status = ready
  quickMutate.mockReset()
  planMutate.mockReset()
})

describe('AiQuickAdd', () => {
  it('hands the result to the form without saving anything', async () => {
    const onResult = vi.fn()
    quickMutate.mockResolvedValue({
      title: 'Leer',
      description: '20 min',
      difficulty: 'novice',
      frequency: 'daily',
    })
    wrap(<AiQuickAdd allowMaster={false} onResult={onResult} />)
    await userEvent.type(screen.getByRole('textbox'), 'leer cada noche')
    await userEvent.click(screen.getByRole('button'))
    expect(quickMutate).toHaveBeenCalledWith({
      text: 'leer cada noche',
      allowMaster: false,
    })
    await waitFor(() =>
      expect(onResult).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Leer' }),
      ),
    )
  })

  it('ignores an answer that arrives after the form was closed', async () => {
    const onResult = vi.fn()
    let answer: (value: unknown) => void = () => {}
    quickMutate.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve
      }),
    )
    const { unmount } = wrap(
      <AiQuickAdd allowMaster={false} onResult={onResult} />,
    )
    await userEvent.type(screen.getByRole('textbox'), 'leer')
    await userEvent.click(screen.getByRole('button'))
    unmount()
    answer({ title: 'Leer' })
    await Promise.resolve()
    await Promise.resolve()
    expect(onResult).not.toHaveBeenCalled()
  })

  it('is hidden without the kill switch and hints at consent otherwise', () => {
    status = { ...ready, enabled: false }
    const { container, unmount } = wrap(
      <AiQuickAdd allowMaster={false} onResult={vi.fn()} />,
    )
    expect(container).toBeEmptyDOMElement()
    unmount()
    status = { ...ready, eligible: false, consent: false, reason: 'no_consent' }
    wrap(<AiQuickAdd allowMaster={false} onResult={vi.fn()} />)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/app/settings')
  })

  it('disables the button when the quota is used up', async () => {
    status = { ...ready, features: { quick_add: { limit: 8, remaining: 0 } } }
    wrap(<AiQuickAdd allowMaster={false} onResult={vi.fn()} />)
    await userEvent.type(screen.getByRole('textbox'), 'x')
    expect(screen.getByRole('button')).toBeDisabled()
  })
})

describe('AiGoalPlan', () => {
  const plan = {
    title: 'Ponerme en forma',
    description: 'd',
    targetValue: 40,
    days: 60,
    rituals: [
      { title: 'Correr', description: '', difficulty: 'novice' },
      { title: 'Estirar', description: '', difficulty: 'novice' },
    ],
  }

  it('previews the plan and applies it only after an explicit click', async () => {
    const onApply = vi.fn().mockResolvedValue(undefined)
    planMutate.mockResolvedValue(plan)
    wrap(
      <AiGoalPlan
        existingTitles={['Meditar']}
        allowMaster={false}
        onApply={onApply}
      />,
    )
    await userEvent.type(screen.getByRole('textbox'), 'ponerme en forma')
    await userEvent.click(screen.getByRole('button', { name: /plan/i }))
    expect(planMutate).toHaveBeenCalledWith({
      intent: 'ponerme en forma',
      existingTitles: ['Meditar'],
      allowMaster: false,
    })
    expect(await screen.findByText('Ponerme en forma')).toBeInTheDocument()
    expect(onApply).not.toHaveBeenCalled()

    await userEvent.click(
      screen.getByRole('button', { name: /aplicar plan|apply plan/i }),
    )
    await waitFor(() => expect(onApply).toHaveBeenCalledWith(plan))
  })

  it('shows the failure of applying the plan', async () => {
    planMutate.mockResolvedValue(plan)
    const { AppError } = await import('@/lib/errors')
    const onApply = vi.fn().mockRejectedValue(new AppError('ai.errorQuota'))
    wrap(
      <AiGoalPlan existingTitles={[]} allowMaster={false} onApply={onApply} />,
    )
    await userEvent.type(screen.getByRole('textbox'), 'x')
    await userEvent.click(screen.getByRole('button', { name: /plan/i }))
    await userEvent.click(
      await screen.findByRole('button', { name: /aplicar plan|apply plan/i }),
    )
    expect(
      await screen.findByText(/alcanzado tu límite|reached your AI/i),
    ).toBeInTheDocument()
  })
})
