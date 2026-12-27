import { expect, test } from '@playwright/test'
import { installMockSupabase, newState } from './fixtures/mockSupabase'

test.use({ timezoneId: 'Pacific/Auckland' })

test.describe('demo account', () => {
  test('is visible on the login page and signs in with clean data', async ({
    page,
  }) => {
    const state = newState({ signedIn: false, isDemo: true })
    await installMockSupabase(page, state)
    await page.goto('/login')
    await expect(page.getByText('demo@example.com')).toBeVisible()
    await expect(page.getByText('Demo-e2e-1')).toBeVisible()

    const login = page.waitForRequest(/\/auth\/v1\/token/)
    await page
      .getByRole('button', { name: 'Entrar con la cuenta de prueba' })
      .click()
    expect((await login).postDataJSON()).toMatchObject({
      email: 'demo@example.com',
      password: 'Demo-e2e-1',
    })
    await expect(page).toHaveURL(/\/app\/dashboard/)
    await expect
      .poll(() => state.rpcCalls.find((c) => c.name === 'reset_demo_account'))
      .toMatchObject({
        body: { p_timezone: 'Pacific/Auckland', p_locale: 'es' },
      })
  })

  test('hides what it cannot do and only closes its own session', async ({
    page,
  }) => {
    await installMockSupabase(page, newState({ isDemo: true }))
    await page.goto('/app/social')
    await expect(page.getByText(/puedes leer el Coven/)).toBeVisible()
    await expect(page.getByRole('textbox')).toHaveCount(0)
    await page.goto('/app/oracle')
    await expect(
      page.getByText(/no está disponible en la cuenta/),
    ).toBeVisible()

    await page.goto('/app/settings')
    await expect(page.getByText(/Estás en la cuenta de prueba/)).toBeVisible()
    await expect(page.locator('input[type=password]')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: /eliminar cuenta/i }),
    ).toHaveCount(0)

    const logout = page.waitForRequest(/\/auth\/v1\/logout/)
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Cerrar sesión' })
      .click()
    expect((await logout).url()).toContain('scope=local')
  })

  test('is not offered while creating an account', async ({ page }) => {
    await installMockSupabase(page, newState({ signedIn: false }))
    await page.goto('/login')
    await page
      .getByRole('button', { name: /crear|regístrate|cuenta\?/i })
      .last()
      .click()
    await expect(page.getByText('demo@example.com')).toHaveCount(0)
  })
})
