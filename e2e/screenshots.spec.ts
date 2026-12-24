import { test } from '@playwright/test'
import { installMockSupabase, newState } from './fixtures/mockSupabase'

// Manual visual review: SHOTS_DIR=/some/dir pnpm test:e2e e2e/screenshots.spec.ts
const dir = process.env.SHOTS_DIR
test.skip(!dir, 'Set SHOTS_DIR to capture screenshots')

for (const [name, path, admin] of [
  ['oracle', '/app/oracle', false],
  ['settings', '/app/settings', false],
  ['habits', '/app/habits', false],
  ['goals', '/app/goals', false],
  ['admin', '/app/admin', true],
] as const) {
  test(`captures ${name}`, async ({ page }, info) => {
    await installMockSupabase(page, newState({ isAdmin: admin }))
    await page.goto(path)
    await page.getByRole('heading', { level: 1 }).waitFor()
    if (name === 'habits')
      await page
        .getByRole('button', { name: /nuevo ritual/i })
        .first()
        .click()
    if (name === 'goals')
      await page
        .getByRole('button', { name: /nuevo objetivo/i })
        .first()
        .click()
    await page.screenshot({
      path: `${dir}/${info.project.name}-${name}.png`,
      fullPage: true,
    })
  })
}
