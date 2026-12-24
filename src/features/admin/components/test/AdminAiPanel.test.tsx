import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AdminAiOverview } from '@/services/adminService'

let overview: AdminAiOverview
const saveConfig = vi.fn()
const setBlock = vi.fn()
const toast = { success: vi.fn(), error: vi.fn(), show: vi.fn() }

vi.mock('@/hooks/useAdminAi', () => ({
  useAdminAi: () => ({
    overview,
    isLoading: false,
    error: null,
    saveConfig: { mutateAsync: saveConfig, isPending: false },
    setBlock: { mutateAsync: setBlock, isPending: false },
  }),
}))
vi.mock('@/hooks/useToast', () => ({ useToast: () => toast }))

import { AdminAiPanel } from '../AdminAiPanel'
import { I18nProvider } from '@/i18n/I18nProvider'

beforeEach(() => {
  saveConfig.mockReset().mockResolvedValue(undefined)
  setBlock.mockReset().mockResolvedValue(undefined)
  toast.success.mockReset()
  overview = {
    config: {
      enabled: true,
      globalDailyCalls: 300,
      userHourly: 5,
      userDaily: 10,
      userMonthly: 80,
      userDailyTokens: 12000,
    },
    today: { calls: 12, failed: 1, tokens: 3400 },
    month: { calls: 90, tokens: 20000 },
    byFeature: [{ feature: 'suggest_rituals', calls: 12 }],
    byModel: [{ model: 'model-a', calls: 11 }],
    topUsers: [{ userId: 'u1', username: 'ana', calls: 7, blocked: false }],
  }
})

const renderPanel = () =>
  render(
    <I18nProvider>
      <AdminAiPanel />
    </I18nProvider>,
  )

describe('AdminAiPanel', () => {
  it('shows usage and per-model counts', () => {
    renderPanel()
    expect(screen.getByText('12', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText(/model-a: 11/)).toBeInTheDocument()
  })

  it('turns the kill switch off only after confirming', async () => {
    renderPanel()
    await userEvent.click(
      screen.getByRole('button', { name: /apagar la ia|turn ai off/i }),
    )
    expect(saveConfig).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(
      Array.from(dialog.querySelectorAll('button')).find((b) =>
        /apagar la ia|turn ai off/i.test(b.textContent ?? ''),
      )!,
    )
    await waitFor(() =>
      expect(saveConfig).toHaveBeenCalledWith({ enabled: false }),
    )
  })

  it('does not save an empty limit as zero', async () => {
    renderPanel()
    const field = screen.getAllByRole('spinbutton')[2]!
    await userEvent.clear(field)
    expect(field).toHaveValue(null)
    expect(screen.getByRole('button', { name: /guardar|save/i })).toBeDisabled()
  })

  it('saves edited limits and blocks a heavy user', async () => {
    renderPanel()
    const save = screen.getByRole('button', { name: /guardar|save/i })
    expect(save).toBeDisabled()
    const field = screen.getAllByRole('spinbutton')[2]!
    await userEvent.clear(field)
    await userEvent.type(field, '3')
    await userEvent.click(save)
    await waitFor(() =>
      // Never `enabled`: the AI may have been turned off from another tab.
      expect(saveConfig).toHaveBeenCalledWith({ userDaily: 3 }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: /^(bloquear a|block) ana$/i }),
    )
    expect(setBlock).toHaveBeenCalledWith({ userId: 'u1', blocked: true })
  })
})
