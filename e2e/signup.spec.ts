import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { installMockSupabase, newState } from './fixtures/mockSupabase'

async function expectAccessible(page: Page) {
  // The language buttons ("ES", read as "Español") are a known issue: point 14
  // of docs/diagnostico-web.md.
  const results = await new AxeBuilder({ page })
    .exclude('button[lang]')
    .analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual(
    [],
  )
}

test('a new visitor goes from the landing to a created account', async ({
  page,
}, info) => {
  const shot = async (name: string) => {
    const dir = process.env.SHOTS_DIR
    if (dir)
      await page.screenshot({
        path: `${dir}/${info.project.name}-signup-${name}.png`,
        fullPage: true,
      })
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const state = newState({ signedIn: false })
  await installMockSupabase(page, state)
  await page.clock.install()
  await page.goto('/')
  await shot('0-landing')
  await page.getByRole('link', { name: 'Crear mi cuenta' }).first().click()
  await expect(page).toHaveTitle(/Crear cuenta/)
  await page.reload()

  const username = page.getByLabel('Nombre de usuario')
  await username.fill('Rubén')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(username).toBeFocused()
  await expect(username).toHaveAttribute('aria-invalid', 'true')
  await shot('1-errors')
  await expectAccessible(page)

  await username.fill('ruben')
  await page.getByLabel('Email').fill('ruben@example.com')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  const signup = page.waitForRequest(/\/auth\/v1\/signup/)
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  expect((await signup).postDataJSON()).toMatchObject({
    email: 'ruben@example.com',
    data: { username: 'ruben' },
  })
  await expect(
    page.getByRole('heading', { name: 'Revisa tu correo' }),
  ).toBeFocused()

  await page.clock.fastForward(60_000)
  const resend = page.waitForRequest(/\/auth\/v1\/resend/)
  await page.getByRole('button', { name: 'Reenviar el correo' }).click()
  expect((await resend).postDataJSON()).toMatchObject({
    type: 'signup',
    email: 'ruben@example.com',
  })
  await expect(page.getByText(/te llegará otro enlace/)).toBeVisible()
  await shot('2-check-email')
  await expectAccessible(page)

  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  expect(state.unhandled).toEqual([])
})
