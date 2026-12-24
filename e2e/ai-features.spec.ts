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

test.describe('AI consent in settings', () => {
  test('turns AI on and off and tells the user what is sent', async ({
    page,
  }) => {
    const state = newState()
    state.aiStatus.consent = false
    state.aiStatus.eligible = false
    state.aiStatus.reason = 'no_consent'
    await open(page, '/app/settings', state)

    const card = page.getByRole('region', { name: 'Inteligencia artificial' })
    await expect(card).toContainText('capa gratuita')
    const toggle = card.getByRole('checkbox', {
      name: 'Permitir funciones de IA',
    })
    await expect(toggle).not.toBeChecked()
    await toggle.check()
    await expect(page.getByText('Funciones de IA activadas.')).toBeVisible()
    await expect(toggle).toBeChecked()
    await toggle.uncheck()
    await expect(page.getByText('Funciones de IA desactivadas.')).toBeVisible()
    expect(state.aiStatus.consent).toBe(false)
  })
})

test.describe('AI quick add', () => {
  test('fills the ritual form without saving it', async ({ page }) => {
    const state = newState({
      aiAnswers: {
        quick_add: {
          data: {
            title: 'Leer',
            description: '20 minutos',
            difficulty: 'novice',
            frequency: 'daily',
          },
        },
      },
    })
    await open(page, '/app/habits', state)
    await page
      .getByRole('button', { name: /nuevo ritual/i })
      .first()
      .click()
    await page
      .getByLabel('Descríbelo en una frase')
      .fill('Leer 20 min cada noche')
    await page.getByRole('button', { name: 'Rellenar con IA' }).click()

    await expect(page.getByLabel('Título')).toHaveValue('Leer')
    expect(state.aiCalls[0]).toMatchObject({
      feature: 'quick_add',
      text: 'Leer 20 min cada noche',
    })
    expect(state.rituals).toHaveLength(0)
  })
})

test.describe('AI goal plan', () => {
  test('does not overwrite another goal opened while applying', async ({
    page,
  }) => {
    const state = newState({
      aiAnswers: {
        goal_plan: {
          data: {
            title: 'Ponerme en forma',
            description: '',
            targetValue: 40,
            days: 60,
            rituals: [
              { title: 'Correr', description: '', difficulty: 'novice' },
            ],
          },
        },
      },
    })
    // Registered after the mock, so it answers first.
    await installMockSupabase(page, state)
    await page.route('**/rest/v1/goals_with_progress**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify([
          {
            id: 'goal-1',
            title: 'Leer doce libros',
            description: '',
            target_date: '2099-12-31',
            target_value: 12,
            ritual_ids: [],
            progress: 0,
          },
        ]),
      }),
    )
    await page.goto('/app/goals')
    let release = () => {}
    const released = new Promise<void>((resolve) => (release = resolve))
    let waiting = false
    await page.route('**/rest/v1/rituals**', async (route) => {
      if (route.request().method() === 'POST') {
        waiting = true
        await released
      }
      await route.fallback()
    })
    await page
      .getByRole('button', { name: /nuevo objetivo/i })
      .first()
      .click()
    await page.getByLabel('Cuéntalo con tus palabras').fill('Ponerme en forma')
    await page.getByRole('button', { name: 'Proponer plan' }).click()
    await page.getByRole('button', { name: 'Aplicar plan' }).click()
    await expect.poll(() => waiting).toBe(true)
    await page
      .getByRole('button', { name: /editar.*leer doce libros/i })
      .click()
    release()

    await expect(page.getByText(/no se ha rellenado/)).toBeVisible()
    await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
      'Leer doce libros',
    )
  })

  test('does not duplicate rituals when applying again after a failure', async ({
    page,
  }) => {
    const state = newState({
      aiAnswers: {
        goal_plan: {
          data: {
            title: 'Ponerme en forma',
            description: '',
            targetValue: 40,
            days: 60,
            rituals: [
              { title: 'Correr', description: '', difficulty: 'novice' },
              { title: 'Estirar', description: '', difficulty: 'novice' },
            ],
          },
        },
      },
    })
    await open(page, '/app/goals', state)
    let failed = false
    await page.route('**/rest/v1/rituals**', async (route) => {
      const isSecond =
        route.request().method() === 'POST' && state.rituals.length === 1
      if (!isSecond || failed) return route.fallback()
      failed = true
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ message: 'boom' }),
      })
    })
    await page
      .getByRole('button', { name: /nuevo objetivo/i })
      .first()
      .click()
    await page.getByLabel('Cuéntalo con tus palabras').fill('Ponerme en forma')
    await page.getByRole('button', { name: 'Proponer plan' }).click()
    const apply = page.getByRole('button', { name: 'Aplicar plan' })
    await apply.click()
    await expect.poll(() => failed).toBe(true)
    await apply.click()

    await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
      'Ponerme en forma',
    )
    expect(state.rituals.map((r) => r.title)).toEqual(['Correr', 'Estirar'])
  })

  test('creates the rituals only after applying and does not save the goal', async ({
    page,
  }) => {
    const state = newState({
      aiAnswers: {
        goal_plan: {
          data: {
            title: 'Ponerme en forma',
            description: 'Antes del verano',
            targetValue: 40,
            days: 60,
            rituals: [
              { title: 'Correr', description: '20 min', difficulty: 'novice' },
              { title: 'Estirar', description: '', difficulty: 'novice' },
            ],
          },
        },
      },
    })
    await open(page, '/app/goals', state)
    await page
      .getByRole('button', { name: /nuevo objetivo/i })
      .first()
      .click()
    await page.getByLabel('Cuéntalo con tus palabras').fill('Ponerme en forma')
    await page.getByRole('button', { name: 'Proponer plan' }).click()

    await expect(
      page.getByRole('heading', { name: 'Ponerme en forma' }),
    ).toBeVisible()
    expect(state.rituals).toHaveLength(0)
    await page.getByRole('button', { name: 'Aplicar plan' }).click()

    await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
      'Ponerme en forma',
    )
    expect(state.rituals.map((r) => r.title)).toEqual(['Correr', 'Estirar'])
    expect(
      state.rpcCalls.filter((call) => call.name === 'save_goal'),
    ).toHaveLength(0)
  })
})

test.describe('weekly coach', () => {
  test('generates the report and then shows it', async ({ page }) => {
    const state = newState({
      aiAnswers: {
        weekly_coach: {
          data: {
            summary: 'Semana mejor que la anterior.',
            win: 'Constancia.',
            focus: 'Fines de semana.',
            tip: 'Hora fija.',
            focusRitualId: null,
          },
        },
      },
    })
    await open(page, '/app/oracle', state)
    await page
      .getByRole('button', { name: 'Generar el informe de esta semana' })
      .click()
    await expect(page.getByText('Semana mejor que la anterior.')).toBeVisible()
    expect(state.aiCalls[0]).toEqual({ feature: 'weekly_coach', locale: 'es' })
  })
})

test.describe('admin AI panel', () => {
  test('shows usage and asks before turning AI off', async ({ page }) => {
    const state = newState({ isAdmin: true })
    await open(page, '/app/admin', state)
    const panel = page.getByRole('region', { name: 'Inteligencia artificial' })
    await expect(panel).toContainText('model-a: 11')
    await panel.getByRole('button', { name: 'Apagar la IA' }).click()
    await expect(page.getByRole('alertdialog')).toBeVisible()
    expect(
      state.rpcCalls.filter((c) => c.name === 'admin_set_ai_config'),
    ).toHaveLength(0)
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Apagar la IA' })
      .click()
    await expect(page.getByText('IA apagada.')).toBeVisible()
    expect(
      state.rpcCalls.find((c) => c.name === 'admin_set_ai_config')?.body,
    ).toMatchObject({ p_enabled: false })
  })

  test('is not reachable for a regular user', async ({ page }) => {
    await open(page, '/app/admin', newState())
    await expect(page).not.toHaveURL(/\/app\/admin$/)
  })
})
