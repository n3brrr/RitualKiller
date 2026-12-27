import { expect, test } from '@playwright/test'
import {
  installMockSupabase,
  newState,
  SUPABASE_URL,
} from './fixtures/mockSupabase'

const DAY = 24 * 60 * 60 * 1000

test('the analytics charts draw the logged completions', async ({ page }) => {
  const ritual = {
    description: '',
    frequency: 'daily',
    essence_reward: 10,
    streak: 3,
    best_streak: 5,
    created_at: '2026-10-01T00:00:00Z',
  }
  const state = newState({
    rituals: [
      { ...ritual, id: 'r1', title: 'Leer', difficulty: 'novice' },
      { ...ritual, id: 'r2', title: 'Correr', difficulty: 'adept' },
    ],
  })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await installMockSupabase(page, state)
  await page.route(`${SUPABASE_URL}/rest/v1/ritual_logs*`, (route) =>
    route.fulfill({
      json: Array.from({ length: 6 }, (_, index) => ({
        id: `l${index}`,
        ritual_id: index % 2 ? 'r1' : 'r2',
        date: new Date(Date.now() - index * DAY).toISOString().slice(0, 10),
        essence_gained: 10,
        protected: false,
      })),
      headers: {
        'access-control-allow-origin': '*',
        'content-range': '0-5/6',
      },
    }),
  )

  await page.goto('/app/analytics')
  await expect(page.locator('.recharts-line-curve')).toBeVisible()
  await expect(
    page.locator('.recharts-bar-rectangle path').first(),
  ).toBeVisible()
  await expect(page.locator('.recharts-pie-sector')).toHaveCount(2)
  expect(errors).toEqual([])
})
