import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RitualCard } from '@/components/rituals/RitualCard'
import { I18nProvider } from '@/i18n/I18nProvider'
import type { Ritual } from '@/types'

const ritual: Ritual = {
  id: 'r1',
  user_id: 'u1',
  title: 'Meditar',
  description: '',
  difficulty: 'novice',
  frequency: 'daily',
  streak: 3,
  bestStreak: 5,
  essenceReward: 10,
  created_at: '2026-01-01T00:00:00.000Z',
}

function setup(title = ritual.title) {
  const callbacks = {
    onToggle: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onMarkYesterday: vi.fn(),
  }
  render(
    <I18nProvider>
      <RitualCard
        ritual={{ ...ritual, title }}
        isDone={false}
        canMarkYesterday
        {...callbacks}
      />
    </I18nProvider>,
  )
  return callbacks
}

const more = () => screen.getByRole('button', { name: /Más acciones/ })

describe('RitualCard', () => {
  beforeEach(() => {
    window.localStorage.setItem('rk_locale', 'es')
  })

  it('hides the secondary actions until the menu opens', () => {
    setup()
    expect(more()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Archivar/ })).toBeNull()
  })

  it.each([
    [/Editar/, 'onEdit', { ...ritual }],
    [/Archivar/, 'onDelete', 'r1'],
    [/ayer/i, 'onMarkYesterday', { ...ritual }],
  ] as const)(
    'runs %s from the menu and closes it',
    async (name, callback, arg) => {
      const user = userEvent.setup()
      const callbacks = setup()
      await user.click(more())
      await user.click(screen.getByRole('button', { name }))
      expect(callbacks[callback]).toHaveBeenCalledWith(arg)
      expect(more()).toHaveAttribute('aria-expanded', 'false')
    },
  )

  it('closes with Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(more())
    await user.keyboard('{Escape}')
    expect(more()).toHaveAttribute('aria-expanded', 'false')
    expect(more()).toHaveFocus()
  })

  it('closes when clicking elsewhere', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(more())
    await user.click(document.body)
    expect(more()).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps the complete button with a very long title', async () => {
    const user = userEvent.setup()
    const title = 'a'.repeat(80)
    const callbacks = setup(title)
    await user.click(screen.getByRole('button', { name: `Completar ${title}` }))
    expect(callbacks.onToggle).toHaveBeenCalled()
  })

  it('scrolls the open menu into view, clear of the bottom bar', async () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    setup()
    await userEvent.click(screen.getByRole('button', { name: /Más acciones/ }))
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
  })
})
