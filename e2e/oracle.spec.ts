import { expect, test, type Page } from '@playwright/test'
import {
  installMockSupabase,
  newState,
  type MockState,
} from './fixtures/mockSupabase'

async function open(page: Page, path: string, state: MockState) {
  await installMockSupabase(page, state)
  await page.goto(path)
}

test.describe('oracle suggestions', () => {
  test('previews suggestions and creates only the ticked ones', async ({
    page,
  }) => {
    const state = newState({
      aiAnswers: {
        suggest_rituals: {
          data: [
            {
              title: 'Apagar pantallas',
              description: 'Una hora antes',
              difficulty: 'novice',
            },
            { title: 'Leer', description: '10 páginas', difficulty: 'master' },
          ],
        },
      },
    })
    await open(page, '/app/oracle', state)

    await expect(
      page.getByRole('heading', { level: 1, name: 'Oráculo' }),
    ).toBeVisible()
    await page.getByLabel('Tu objetivo').fill('Dormir mejor')
    await page.getByRole('button', { name: 'Consultar al Oráculo' }).click()

    const boxes = page.getByRole('checkbox')
    await expect(boxes).toHaveCount(2)
    expect(state.aiCalls[0]).toMatchObject({
      feature: 'suggest_rituals',
      goal: 'Dormir mejor',
      locale: 'es',
    })
    expect(state.rituals).toHaveLength(0)

    await boxes.first().uncheck()
    await page.getByRole('button', { name: 'Crear 1 ritual' }).click()
    await expect(page.getByText('1 ritual creado')).toBeVisible()
    expect(state.rituals).toHaveLength(1)
    // The user has no Binding Contract: master is downgraded.
    expect(state.rituals[0]).toMatchObject({
      title: 'Leer',
      difficulty: 'adept',
    })
  })

  test('asks for consent before anything else', async ({ page }) => {
    const state = newState()
    state.aiStatus.consent = false
    state.aiStatus.eligible = false
    state.aiStatus.reason = 'no_consent'
    await open(page, '/app/oracle', state)
    await expect(
      page.getByRole('link', { name: 'Ajustes' }).last(),
    ).toBeVisible()
    await expect(page.getByLabel('Tu objetivo')).toBeDisabled()
    expect(state.aiCalls).toHaveLength(0)
  })

  test('shows a translated message when the quota is exceeded', async ({
    page,
  }) => {
    const state = newState({
      aiAnswers: { suggest_rituals: { error: 'quota_exceeded', status: 429 } },
    })
    await open(page, '/app/oracle', state)
    await page.getByLabel('Tu objetivo').fill('Correr')
    await page.getByRole('button', { name: 'Consultar al Oráculo' }).click()
    await expect(
      page.getByRole('status').filter({ hasText: 'límite' }),
    ).toBeVisible()
  })

  test('has no horizontal scroll', async ({ page }) => {
    await open(page, '/app/oracle', newState())
    await expect(
      page.getByRole('heading', { level: 1, name: 'Oráculo' }),
    ).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(overflow).toBe(false)
  })
})
