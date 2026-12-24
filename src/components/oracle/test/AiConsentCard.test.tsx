import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AiStatus } from '@/services/ai'

const mutateAsync = vi.fn()
let status: AiStatus | undefined

vi.mock('@/hooks/useAi', () => ({
  useAiStatus: () => ({ data: status, isLoading: false }),
  useAiConsent: () => ({ mutateAsync, isPending: false }),
}))
const toast = { success: vi.fn(), error: vi.fn(), show: vi.fn() }
vi.mock('@/hooks/useToast', () => ({ useToast: () => toast }))

import { AiConsentCard } from '../AiConsentCard'
import { I18nProvider } from '@/i18n/I18nProvider'

const base: AiStatus = {
  enabled: true,
  consent: false,
  eligible: false,
  reason: 'no_consent',
  dailyLimit: 10,
  dailyRemaining: 10,
  features: {},
}

function renderCard() {
  return render(
    <I18nProvider>
      <AiConsentCard />
    </I18nProvider>,
  )
}

beforeEach(() => {
  mutateAsync.mockReset()
  toast.success.mockReset()
  toast.error.mockReset()
  status = base
})

describe('AiConsentCard', () => {
  it('turns consent on and confirms with a toast', async () => {
    mutateAsync.mockResolvedValue(undefined)
    renderCard()
    await userEvent.click(screen.getByRole('checkbox'))
    expect(mutateAsync).toHaveBeenCalledWith(true)
    await waitFor(() => expect(toast.success).toHaveBeenCalled())
  })

  it('turns consent off when it was on', async () => {
    status = { ...base, consent: true, eligible: true, reason: null }
    mutateAsync.mockResolvedValue(undefined)
    renderCard()
    const box = screen.getByRole('checkbox')
    expect(box).toBeChecked()
    await userEvent.click(box)
    expect(mutateAsync).toHaveBeenCalledWith(false)
  })

  it('shows an error toast when saving fails', async () => {
    mutateAsync.mockRejectedValue(new Error('boom'))
    renderCard()
    await userEvent.click(screen.getByRole('checkbox'))
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
  })

  it('lets the user withdraw the consent while the AI is off', async () => {
    status = { ...base, enabled: false, consent: true }
    mutateAsync.mockResolvedValue(undefined)
    renderCard()
    await userEvent.click(screen.getByRole('checkbox'))
    expect(mutateAsync).toHaveBeenCalledWith(false)
  })

  it('is disabled while the global kill switch is off', () => {
    status = { ...base, enabled: false }
    renderCard()
    expect(screen.getByRole('checkbox')).toBeDisabled()
  })

  it('tells the user what is and is not sent', () => {
    renderCard()
    expect(screen.getByText(/free tier|capa gratuita/i)).toBeInTheDocument()
  })
})
