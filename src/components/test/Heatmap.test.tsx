import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Heatmap } from '@/components/Heatmap'
import { I18nProvider } from '@/i18n/I18nProvider'
import type { RitualLog } from '@/types'

const log: RitualLog = {
  id: 'l1',
  ritualId: 'r1',
  user_id: 'u1',
  date: '2026-11-13',
  essence_gained: 10,
  protected: false,
}

describe('Heatmap', () => {
  // jsdom has no layout: fake the width of the year of columns.
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
      configurable: true,
      get: () => 828,
    })
  })

  afterEach(() => {
    delete (HTMLElement.prototype as { scrollWidth?: number }).scrollWidth
  })

  it('scrolls to the most recent weeks', () => {
    const view = (logs: RitualLog[]) => (
      <I18nProvider>
        <Heatmap logs={logs} />
      </I18nProvider>
    )
    const { container, rerender } = render(view([]))
    const scroller = container.querySelector('.overflow-x-auto')!
    expect(scroller.scrollLeft).toBe(828)

    scroller.scrollLeft = 0
    rerender(view([log]))
    expect(scroller.scrollLeft).toBe(828)
  })
})
