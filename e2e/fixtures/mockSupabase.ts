import type { Page, Route } from '@playwright/test'

/**
 * A tiny in-memory Supabase for browser tests: Auth, PostgREST, RPC and the
 * `ai-assist` Edge Function. Requests never leave the machine, so the suite
 * needs no backend and no Gemini key.
 */
export const SUPABASE_URL = 'https://e2e.supabase.test'
const USER_ID = '11111111-1111-4111-8111-111111111111'

export interface AiStatusState {
  enabled: boolean
  consent: boolean
  eligible: boolean
  reason: string | null
  daily_limit: number
  daily_remaining: number
  features: Record<string, { limit: number; remaining: number }>
}

export interface MockState {
  /** False opens the app without a session. */
  signedIn: boolean
  isAdmin: boolean
  isDemo: boolean
  aiStatus: AiStatusState
  rituals: Record<string, unknown>[]
  coachReport: unknown
  /** Bodies received by ai-assist, in order. */
  aiCalls: Record<string, unknown>[]
  /** Every other RPC call, by name. */
  rpcCalls: { name: string; body: unknown }[]
  /** ai-assist answer per feature: JSON for 200, or an error code. */
  aiAnswers: Record<
    string,
    { data: unknown } | { error: string; status: number }
  >
  unhandled: string[]
}

export function readyStatus(): AiStatusState {
  return {
    enabled: true,
    consent: true,
    eligible: true,
    reason: null,
    daily_limit: 10,
    daily_remaining: 9,
    features: {
      suggest_rituals: { limit: 4, remaining: 3 },
      quick_add: { limit: 8, remaining: 8 },
      goal_plan: { limit: 2, remaining: 2 },
      weekly_coach: { limit: 1, remaining: 1 },
    },
  }
}

export function newState(overrides: Partial<MockState> = {}): MockState {
  return {
    signedIn: true,
    isAdmin: false,
    isDemo: false,
    aiStatus: readyStatus(),
    rituals: [],
    coachReport: null,
    aiCalls: [],
    rpcCalls: [],
    aiAnswers: {},
    unhandled: [],
    ...overrides,
  }
}

const json = (route: Route, body: unknown, status = 200, headers = {}) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*', ...headers },
    body: JSON.stringify(body),
  })

function session() {
  const user = {
    id: USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'ana@example.com',
    email_confirmed_at: '2026-01-01T00:00:00Z',
    app_metadata: {},
    user_metadata: { username: 'ana' },
    created_at: '2026-01-01T00:00:00Z',
  }
  return {
    access_token: 'e2e.access.token',
    refresh_token: 'e2e-refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user,
  }
}

export async function installMockSupabase(page: Page, state: MockState) {
  await page.addInitScript(
    (value) => {
      if (value)
        window.localStorage.setItem('sb-e2e-auth-token', JSON.stringify(value))
      window.localStorage.setItem('rk_locale', 'es')
    },
    state.signedIn ? session() : null,
  )

  const profile = () => ({
    id: USER_ID,
    username: 'ana',
    avatar_url: null,
    essence: 120,
    lifetime_essence: 300,
    is_admin: state.isAdmin,
    is_demo: state.isDemo,
    locale: 'es',
    suspended_until: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  })

  await page.route(`${SUPABASE_URL}/**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const path = url.pathname

    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': '*',
        },
      })
    }

    if (path.startsWith('/auth/v1/user')) return json(route, session().user)
    if (path.startsWith('/auth/v1/token')) return json(route, session())
    if (path.startsWith('/auth/v1/logout')) return json(route, {}, 204)
    // Email confirmation is on: signing up returns a user and no session.
    if (path.startsWith('/auth/v1/signup'))
      return json(route, { ...session().user, email_confirmed_at: null })
    if (path.startsWith('/auth/v1/resend')) return json(route, {})

    if (path === '/functions/v1/ai-assist') {
      const body = request.postDataJSON() as Record<string, unknown>
      state.aiCalls.push(body)
      const answer = state.aiAnswers[String(body.feature)]
      if (!answer) return json(route, { error: 'ai_unavailable' }, 502)
      if ('error' in answer)
        return json(route, { error: answer.error }, answer.status)
      return json(route, { data: answer.data })
    }

    if (path.startsWith('/rest/v1/rpc/')) {
      const name = path.split('/').pop()!
      const body = request.postDataJSON() as unknown
      switch (name) {
        case 'user_today':
          return json(route, '2026-12-18')
        case 'ai_status':
          return json(route, state.aiStatus)
        case 'set_ai_consent': {
          const enabled = (body as { p_enabled: boolean }).p_enabled
          state.aiStatus.consent = enabled
          state.aiStatus.eligible = enabled
          state.aiStatus.reason = enabled ? null : 'no_consent'
          return json(route, null)
        }
        case 'ai_coach_week':
          return json(route, '2026-12-14')
        case 'admin_ai_overview':
          return json(route, {
            config: {
              enabled: true,
              global_daily_calls: 300,
              user_hourly: 5,
              user_daily: 10,
              user_monthly: 80,
              user_daily_tokens: 12000,
            },
            today: { calls: 12, failed: 1, tokens: 3400 },
            month: { calls: 90, tokens: 20000 },
            byFeature: [{ feature: 'suggest_rituals', calls: 12 }],
            byModel: [{ model: 'model-a', calls: 11 }],
            topUsers: [
              { userId: 'u2', username: 'bruno', calls: 7, blocked: false },
            ],
            features: [],
          })
        case 'admin_metrics':
          return json(route, {
            total_users: 3,
            active_today: 1,
            total_rituals: 4,
            completions_today: 2,
            pending_reports: 0,
            errors_24h: 0,
          })
        default:
          state.rpcCalls.push({ name, body })
          return json(route, name === 'save_goal' ? 'goal-1' : null)
      }
    }

    if (path.startsWith('/rest/v1/')) {
      const table = path.split('/').pop()!
      const wantsObject = (request.headers()['accept'] ?? '').includes(
        'vnd.pgrst.object',
      )
      let rows: unknown[] = []
      if (method === 'GET' || method === 'HEAD') {
        if (table === 'profiles') rows = [profile()]
        else if (table === 'user_settings')
          rows = [
            {
              user_id: USER_ID,
              notifications_enabled: true,
              reminder_time: '20:00:00',
              timezone: 'Europe/Madrid',
            },
          ]
        else if (table === 'rituals_with_streak') rows = state.rituals
        else if (table === 'ai_coach_reports')
          rows = state.coachReport ? [{ content: state.coachReport }] : []
        else if (
          ![
            'inventory',
            'active_buffs',
            'ritual_logs',
            'rituals',
            'goals_with_progress',
            'notifications',
            'moderation_actions',
            'reports',
            'report_details',
            'error_logs',
          ].includes(table)
        )
          state.unhandled.push(`GET ${table}`)
      } else if (method === 'POST' && table === 'rituals') {
        const row = {
          streak: 0,
          best_streak: 0,
          essence_reward: 10,
          created_at: '2026-12-18T10:00:00Z',
          ...(request.postDataJSON() as object),
          id: `r${state.rituals.length + 1}`,
        }
        state.rituals.push(row)
        rows = [row]
      } else {
        state.unhandled.push(`${method} ${table}`)
      }
      const range = `0-${Math.max(rows.length - 1, 0)}/${rows.length}`
      if (wantsObject)
        return rows.length
          ? json(route, rows[0], 200)
          : json(route, { message: 'no rows', code: 'PGRST116' }, 406)
      return json(route, rows, 200, { 'content-range': range })
    }

    state.unhandled.push(`${method} ${path}`)
    return json(route, {})
  })
}
