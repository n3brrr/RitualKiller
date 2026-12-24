import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { installMockSupabase, newState } from './fixtures/mockSupabase'

for (const [name, path, admin] of [
  ['oracle', '/app/oracle', false],
  ['settings', '/app/settings', false],
  ['admin', '/app/admin', true],
] as const) {
  test(`${name} page has no accessibility violations`, async ({ page }) => {
    await installMockSupabase(page, newState({ isAdmin: admin }))
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`),
    ).toEqual([])
  })
}
