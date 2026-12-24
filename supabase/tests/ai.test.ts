import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestDb, expectError, type TestDb } from './support/db'

let t: TestDb

beforeAll(async () => {
  t = await createTestDb()
})

afterAll(async () => {
  await t.close()
})

/** A user that passes every eligibility check. */
async function eligibleUser(): Promise<string> {
  const id = await t.createUser()
  await t.query(
    "update public.profiles set created_at = now() - interval '3 days' where id = $1",
    [id],
  )
  await t.query(
    'update public.user_settings set ai_consent_at = now() where user_id = $1',
    [id],
  )
  return id
}

const reserve = (userId: string, feature = 'suggest_rituals') =>
  t.as(
    null,
    () =>
      t.one<{ ai_reserve: string }>('select public.ai_reserve($1, $2)', [
        userId,
        feature,
      ]),
    'service_role',
  )

async function resetConfig() {
  await t.query('delete from public.ai_usage')
  await t.query('delete from public.ai_daily_calls')
  await t.query('delete from public.ai_blocks')
  await t.query(
    `update public.ai_config set enabled = true, global_daily_calls = 300,
       user_hourly = 5, user_daily = 10, user_monthly = 80,
       user_daily_tokens = 12000, min_account_age_hours = 24`,
  )
  await t.query('update public.ai_feature_limits set enabled = true')
  await t.query(
    `update public.ai_feature_limits set per_hour = 2, per_day = 4, per_month = 30
     where feature = 'suggest_rituals'`,
  )
}

beforeEach(resetConfig)

describe('ai defaults', () => {
  it('allows a weekly report in months with five Mondays', async () => {
    const row = await t.one<{ per_month: number }>(
      "select per_month from public.ai_feature_limits where feature = 'weekly_coach'",
    )
    expect(row.per_month).toBe(5)
  })

  it('ships switched off', async () => {
    const fresh = await createTestDb()
    const row = await fresh.one<{ enabled: boolean }>(
      'select enabled from public.ai_config',
    )
    expect(row.enabled).toBe(false)
    await fresh.close()
  })
})

describe('ai_reserve eligibility', () => {
  it('rejects when the kill switch is off', async () => {
    const user = await eligibleUser()
    await t.query('update public.ai_config set enabled = false')
    await expectError(reserve(user), /ai_disabled/)
  })

  it('rejects a disabled feature and an unknown feature', async () => {
    const user = await eligibleUser()
    await t.query(
      "update public.ai_feature_limits set enabled = false where feature = 'quick_add'",
    )
    await expectError(reserve(user, 'quick_add'), /ai_disabled/)
    await expectError(reserve(user, 'made_up'), /ai_disabled/)
  })

  it('requires consent, a confirmed email and a minimum account age', async () => {
    const noConsent = await eligibleUser()
    await t.query(
      'update public.user_settings set ai_consent_at = null where user_id = $1',
      [noConsent],
    )
    await expectError(reserve(noConsent), /ai_not_eligible/)

    const unconfirmed = await eligibleUser()
    await t.query(
      'update auth.users set email_confirmed_at = null where id = $1',
      [unconfirmed],
    )
    await expectError(reserve(unconfirmed), /ai_not_eligible/)

    const fresh = await t.createUser()
    await t.query(
      'update public.user_settings set ai_consent_at = now() where user_id = $1',
      [fresh],
    )
    await expectError(reserve(fresh), /ai_not_eligible/)
  })

  it('rejects blocked and suspended users', async () => {
    const blocked = await eligibleUser()
    await t.query('insert into public.ai_blocks (user_id) values ($1)', [
      blocked,
    ])
    await expectError(reserve(blocked), /ai_not_eligible/)

    const suspended = await eligibleUser()
    await t.query(
      "update public.profiles set suspended_until = now() + interval '1 day' where id = $1",
      [suspended],
    )
    await expectError(reserve(suspended), /ai_not_eligible/)
  })

  it('does not insert a row when a reservation is rejected', async () => {
    const user = await eligibleUser()
    await t.query('update public.ai_config set enabled = false')
    await expectError(reserve(user))
    const rows = await t.query('select 1 from public.ai_usage')
    expect(rows).toHaveLength(0)
  })
})

describe('ai_reserve limits', () => {
  it('enforces the per-feature hourly limit', async () => {
    const user = await eligibleUser()
    await reserve(user)
    await reserve(user)
    await expectError(reserve(user), /quota_exceeded/)
    // Another feature is unaffected.
    await reserve(user, 'quick_add')
  })

  it('enforces the per-feature daily and monthly limits', async () => {
    const user = await eligibleUser()
    await t.query(
      "update public.ai_feature_limits set per_hour = 10, per_day = 3, per_month = 30 where feature = 'suggest_rituals'",
    )
    for (let i = 0; i < 3; i += 1) await reserve(user)
    await expectError(reserve(user), /quota_exceeded/)

    await t.query('delete from public.ai_usage')
    await t.query(
      "update public.ai_feature_limits set per_day = 30, per_month = 2 where feature = 'suggest_rituals'",
    )
    await reserve(user)
    await reserve(user)
    await expectError(reserve(user), /quota_exceeded/)
  })

  it('enforces the per-user total across features', async () => {
    const user = await eligibleUser()
    await t.query('update public.ai_config set user_hourly = 3')
    await reserve(user, 'suggest_rituals')
    await reserve(user, 'quick_add')
    await reserve(user, 'goal_plan')
    await expectError(reserve(user, 'weekly_coach'), /quota_exceeded/)
  })

  it('enforces the daily token cap using completed calls', async () => {
    const user = await eligibleUser()
    await t.query('update public.ai_config set user_daily_tokens = 100')
    const { ai_reserve: id } = await reserve(user)
    await t.as(
      null,
      () =>
        t.query("select public.ai_complete($1, 'ok', 'm', 80, 40, 300)", [id]),
      'service_role',
    )
    await expectError(reserve(user), /quota_exceeded/)
  })

  it('does not let one user consume another user quota', async () => {
    const a = await eligibleUser()
    const b = await eligibleUser()
    await reserve(a)
    await reserve(a)
    await expectError(reserve(a), /quota_exceeded/)
    await reserve(b)
  })

  it('applies the global daily cap', async () => {
    const a = await eligibleUser()
    const b = await eligibleUser()
    await t.query('update public.ai_config set global_daily_calls = 2')
    await reserve(a)
    await reserve(b)
    await expectError(reserve(a, 'quick_add'), /ai_budget_exhausted/)
  })

  it('caps repeated failures without using the daily quota', async () => {
    const user = await eligibleUser()
    await t.query(
      "update public.ai_feature_limits set per_hour = 10, per_day = 30 where feature = 'suggest_rituals'",
    )
    await t.query(
      'update public.ai_config set user_hourly = 20, user_daily = 50',
    )
    for (let i = 0; i < 5; i += 1) {
      const { ai_reserve: id } = await reserve(user)
      await t.as(
        null,
        () =>
          t.query("select public.ai_complete($1, 'failed', 'm', 0, 0, 10)", [
            id,
          ]),
        'service_role',
      )
    }
    await expectError(reserve(user), /quota_exceeded/)
  })

  it('clamps config values above the hard ceilings', async () => {
    const user = await eligibleUser()
    await t.query(
      `update public.ai_feature_limits set per_hour = 2000, per_day = 2000, per_month = 2000
       where feature = 'quick_add'`,
    )
    await t.query(
      'update public.ai_config set user_hourly = 2000, user_daily = 2000, user_monthly = 2000',
    )
    for (let i = 0; i < 10; i += 1) await reserve(user, 'quick_add')
    await expectError(reserve(user, 'quick_add'), /quota_exceeded/)
  })

  // PGlite has a single connection and runs these one after another, so this
  // checks the count, not the advisory lock (not covered by automated tests).
  it('lets exactly the allowed number through in a burst of requests', async () => {
    const user = await eligibleUser()
    await t.query(
      "update public.ai_feature_limits set per_hour = 5, per_day = 30 where feature = 'suggest_rituals'",
    )
    await t.query(
      'update public.ai_config set user_hourly = 20, user_daily = 50',
    )
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => reserve(user)),
    )
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(5)
    const rows = await t.query('select 1 from public.ai_usage')
    expect(rows).toHaveLength(5)
  })
})

describe('global daily cap', () => {
  const setCap = (cap: number) =>
    t.query('update public.ai_config set global_daily_calls = $1', [cap])
  const calls = () =>
    t.one<{ calls: number }>('select calls from public.ai_daily_calls')
  const complete = (id: string, status: string, attempts?: number | null) =>
    t.as(
      null,
      () =>
        attempts === undefined
          ? t.query('select public.ai_complete($1, $2, $3, 0, 0, 10)', [
              id,
              status,
              'm',
            ])
          : t.query('select public.ai_complete($1, $2, $3, 0, 0, 10, $4)', [
              id,
              status,
              'm',
              attempts,
            ]),
      'service_role',
    )

  it('counts failed calls', async () => {
    await setCap(2)
    const user = await eligibleUser()
    for (let i = 0; i < 2; i += 1)
      await complete((await reserve(user)).ai_reserve, 'failed')
    await expectError(reserve(await eligibleUser()), /ai_budget_exhausted/)
  })

  it('counts every model tried, once and within bounds', async () => {
    const user = await eligibleUser()
    const { ai_reserve: a } = await reserve(user)
    await complete(a, 'ok', 3)
    await complete(a, 'ok', 3)
    expect(await calls()).toEqual({ calls: 3 })
    const { ai_reserve: b } = await reserve(user)
    await complete(b, 'ok', 1000)
    expect(await calls()).toEqual({ calls: 6 })
    // The function deployed before this migration sends no attempts.
    const { ai_reserve: c } = await reserve(user, 'quick_add')
    await complete(c, 'ok')
    const { ai_reserve: d } = await reserve(user, 'quick_add')
    await complete(d, 'ok', null)
    expect(await calls()).toEqual({ calls: 8 })
  })

  it('is not freed by deleting the account', async () => {
    await setCap(1)
    const user = await eligibleUser()
    await reserve(user)
    await t.query('delete from auth.users where id = $1', [user])
    await expectError(reserve(await eligibleUser()), /ai_budget_exhausted/)
  })

  it('starts again every UTC day and purges old days', async () => {
    await setCap(1)
    await t.query(
      `insert into public.ai_daily_calls (day, calls)
       select (now() at time zone 'utc')::date - n, 500 from unnest(array[1, 40]) n`,
    )
    await reserve(await eligibleUser())
    const days = await t.query('select calls from public.ai_daily_calls')
    expect(days).toHaveLength(2)
  })

  it('stops a user who fails ten times in a day', async () => {
    const user = await eligibleUser()
    await t.query(
      `insert into public.ai_usage (user_id, feature, status, created_at)
       select $1, 'quick_add', 'failed',
         greatest(date_trunc('day', now() at time zone 'utc') at time zone 'utc',
                  now() - interval '2 hours')
       from generate_series(1, 10)`,
      [user],
    )
    await expectError(reserve(user), /quota_exceeded/)
    const { ai_status: status } = await t.as(user, () =>
      t.one<{
        ai_status: {
          daily_remaining: number
          features: Record<string, { remaining: number }>
        }
      }>('select public.ai_status()'),
    )
    expect(status.features.quick_add!.remaining).toBe(0)
    expect(status.daily_remaining).toBe(0)
  })

  it('shows nothing left when the user has no tokens', async () => {
    const user = await eligibleUser()
    await t.query(
      `insert into public.ai_usage (user_id, feature, status, tokens_in)
       values ($1, 'quick_add', 'ok', 12000)`,
      [user],
    )
    const { ai_status: status } = await t.as(user, () =>
      t.one<{ ai_status: { daily_remaining: number } }>(
        'select public.ai_status()',
      ),
    )
    expect(status.daily_remaining).toBe(0)
  })

  it('keeps the counter out of reach of the API roles', async () => {
    const user = await eligibleUser()
    for (const id of [user, null]) {
      await expectError(
        t.as(id, () => t.query('select * from public.ai_daily_calls')),
        /permission denied/,
      )
      await expectError(
        t.as(id, () =>
          t.query("select public.ai_complete(1, 'ok', 'm', 0, 0, 0, 1)"),
        ),
        /permission denied/,
      )
    }
  })
})

describe('ai_complete', () => {
  it('closes a reservation once and clamps its values', async () => {
    const user = await eligibleUser()
    const { ai_reserve: id } = await reserve(user)
    await t.as(
      null,
      () =>
        t.query(
          "select public.ai_complete($1, 'ok', 'gemini-test', 5000000, -4, 5)",
          [id],
        ),
      'service_role',
    )
    const row = await t.one<{
      status: string
      tokens_in: number
      tokens_out: number
    }>(
      'select status, tokens_in, tokens_out from public.ai_usage where id = $1',
      [id],
    )
    expect(row).toEqual({ status: 'ok', tokens_in: 1000000, tokens_out: 0 })

    // A second completion cannot rewrite it.
    await t.as(
      null,
      () =>
        t.query("select public.ai_complete($1, 'failed', 'x', 0, 0, 0)", [id]),
      'service_role',
    )
    const again = await t.one<{ status: string }>(
      'select status from public.ai_usage where id = $1',
      [id],
    )
    expect(again.status).toBe('ok')
  })

  it('rejects an invalid status', async () => {
    const user = await eligibleUser()
    const { ai_reserve: id } = await reserve(user)
    await expectError(
      t.as(
        null,
        () =>
          t.query("select public.ai_complete($1, 'reserved', 'm', 0, 0, 0)", [
            id,
          ]),
        'service_role',
      ),
      /invalid status/,
    )
  })
})

describe('ai permissions', () => {
  it('does not let authenticated or anon users reserve or complete', async () => {
    const user = await eligibleUser()
    await expectError(
      t.as(user, () =>
        t.query("select public.ai_reserve($1, 'quick_add')", [user]),
      ),
      /permission denied/,
    )
    await expectError(
      t.as(null, () =>
        t.query("select public.ai_reserve($1, 'quick_add')", [user]),
      ),
      /permission denied/,
    )
    await expectError(
      t.as(user, () =>
        t.query("select public.ai_complete(1, 'ok', 'm', 0, 0, 0)"),
      ),
      /permission denied/,
    )
  })

  it('does not let users read or write usage and config tables', async () => {
    const user = await eligibleUser()
    await reserve(user)
    for (const table of [
      'ai_usage',
      'ai_config',
      'ai_feature_limits',
      'ai_blocks',
    ]) {
      const rows = await t.as(user, () =>
        t.query(`select * from public.${table}`),
      )
      expect(rows).toHaveLength(0)
    }
    await t.as(user, () =>
      t.query('update public.ai_config set enabled = false'),
    )
    await t.as(user, () =>
      t.query('update public.ai_feature_limits set per_day = 9999'),
    )
    await t.as(user, () => t.query('delete from public.ai_usage'))
    const config = await t.one<{ enabled: boolean }>(
      'select enabled from public.ai_config',
    )
    expect(config.enabled).toBe(true)
    expect(await t.query('select 1 from public.ai_usage')).toHaveLength(1)
    await expectError(
      t.as(user, () =>
        t.query(
          "insert into public.ai_usage (user_id, feature) values ($1, 'quick_add')",
          [user],
        ),
      ),
    )
  })

  it('does not let anon call ai_status or set_ai_consent', async () => {
    await expectError(
      t.as(null, () => t.query('select public.ai_status()')),
      /permission denied/,
    )
    await expectError(
      t.as(null, () => t.query('select public.set_ai_consent(true)')),
      /permission denied/,
    )
  })

  it('removed the old consume_ai_quota function', async () => {
    const rows = await t.query(
      "select 1 from pg_proc where proname = 'consume_ai_quota'",
    )
    expect(rows).toHaveLength(0)
  })
})

describe('ai_status and consent', () => {
  it('reports the caller own state and remaining quota', async () => {
    const user = await t.createUser()
    const before = await t.as(user, () =>
      t.one<{ ai_status: Record<string, unknown> }>(
        'select public.ai_status()',
      ),
    )
    expect(before.ai_status).toMatchObject({
      enabled: true,
      consent: false,
      eligible: false,
      reason: 'no_consent',
    })

    await t.as(user, () => t.query('select public.set_ai_consent(true)'))
    const consent = await t.one<{ ai_consent_at: string | null }>(
      'select ai_consent_at from public.user_settings where user_id = $1',
      [user],
    )
    expect(consent.ai_consent_at).not.toBeNull()

    const ready = await eligibleUser()
    await reserve(ready)
    const status = await t.as(ready, () =>
      t.one<{
        ai_status: {
          eligible: boolean
          daily_remaining: number
          features: Record<string, { limit: number; remaining: number }>
        }
      }>('select public.ai_status()'),
    )
    expect(status.ai_status.eligible).toBe(true)
    expect(status.ai_status.daily_remaining).toBe(9)
    // 3 left today, but only 1 this hour: the UI must show what is usable now.
    expect(status.ai_status.features.suggest_rituals).toEqual({
      limit: 4,
      remaining: 1,
    })
    await t.query(
      "update public.ai_usage set created_at = now() - interval '61 minutes' where user_id = $1",
      [ready],
    )
    await t.query(
      "update public.ai_feature_limits set per_month = 0 where feature = 'suggest_rituals'",
    )
    const monthly = await t.as(ready, () =>
      t.one<{ left: number }>(
        "select (public.ai_status() #>> '{features,suggest_rituals,remaining}')::int as left",
      ),
    )
    expect(monthly.left).toBe(0)

    await t.as(ready, () => t.query('select public.set_ai_consent(false)'))
    const revoked = await t.one<{ ai_consent_at: string | null }>(
      'select ai_consent_at from public.user_settings where user_id = $1',
      [ready],
    )
    expect(revoked.ai_consent_at).toBeNull()
  })
})

describe('weekly coach context and reports', () => {
  it('builds numbers only, from the caller data, and is service_role only', async () => {
    const user = await eligibleUser()
    const other = await eligibleUser()
    const ritual = await t.as(user, () =>
      t.one<{ id: string }>(
        "insert into public.rituals (user_id, title, difficulty) values ($1, 'Secret title', 'novice') returning id",
        [user],
      ),
    )
    await t.query(
      'insert into public.ritual_logs (ritual_id, user_id, date) values ($1, $2, current_date), ($1, $2, current_date - 1), ($1, $2, current_date - 9)',
      [ritual.id, user],
    )
    const row = await t.as(
      null,
      () =>
        t.one<{ ai_coach_context: Record<string, unknown> }>(
          'select public.ai_coach_context($1)',
          [user],
        ),
      'service_role',
    )
    const context = row.ai_coach_context as {
      completionsThisWeek: number
      completionsLastWeek: number
      activeRituals: number
      rituals: Record<string, unknown>[]
    }
    expect(context.completionsThisWeek).toBe(2)
    expect(context.completionsLastWeek).toBe(1)
    expect(context.activeRituals).toBe(1)
    expect(context.rituals[0]).toMatchObject({ n: 1, difficulty: 'novice' })
    expect(JSON.stringify(context)).not.toContain('Secret')
    const empty = await t.as(
      null,
      () =>
        t.one<{ ai_coach_context: { activeRituals: number } }>(
          'select public.ai_coach_context($1)',
          [other],
        ),
      'service_role',
    )
    expect(empty.ai_coach_context.activeRituals).toBe(0)

    await expectError(
      t.as(user, () => t.query('select public.ai_coach_context($1)', [user])),
      /permission denied/,
    )
  })

  it('lets users read only their own reports and never write them', async () => {
    const a = await eligibleUser()
    const b = await eligibleUser()
    await t.query(
      'insert into public.ai_coach_reports (user_id, week_start, content) values ($1, current_date, \'{"summary":"a"}\'), ($2, current_date, \'{"summary":"b"}\')',
      [a, b],
    )
    const rows = await t.as(a, () =>
      t.query<{ user_id: string }>(
        'select user_id from public.ai_coach_reports',
      ),
    )
    expect(rows).toEqual([{ user_id: a }])
    await expectError(
      t.as(a, () =>
        t.query(
          "insert into public.ai_coach_reports (user_id, week_start, content) values ($1, current_date - 7, '{}')",
          [a],
        ),
      ),
    )
    await t.as(a, () =>
      t.query("update public.ai_coach_reports set content = '{}'"),
    )
    const untouched = await t.one<{ content: { summary: string } }>(
      'select content from public.ai_coach_reports where user_id = $1',
      [a],
    )
    expect(untouched.content.summary).toBe('a')
  })
})

describe('withdrawing the consent', () => {
  const addReport = (user: string, week = 'current_date') =>
    t.query(
      `insert into public.ai_coach_reports (user_id, week_start, content)
       values ($1, ${week}, '{"summary":"s"}')`,
      [user],
    )
  const weeks = (user: string) =>
    t.query('select 1 from public.ai_coach_reports where user_id = $1', [user])

  it.each([
    ['the RPC', 'select public.set_ai_consent(false)'],
    [
      'a direct update',
      'update public.user_settings set ai_consent_at = null where user_id = auth.uid()',
    ],
  ])('deletes only the reports of the user, through %s', async (_, sql) => {
    const user = await eligibleUser()
    const other = await eligibleUser()
    await addReport(user)
    await addReport(other)
    await t.as(user, () => t.query(sql))
    expect(await weeks(user)).toHaveLength(0)
    expect(await weeks(other)).toHaveLength(1)
  })

  it('does not store a report that was being generated', async () => {
    const user = await eligibleUser()
    await t.as(user, () => t.query('select public.set_ai_consent(false)'))
    await addReport(user)
    expect(await weeks(user)).toHaveLength(0)
  })

  it('removes reports older than five weeks when a new one is stored', async () => {
    const user = await eligibleUser()
    await addReport(user, 'current_date - 36')
    await addReport(user, 'current_date - 7')
    await addReport(user)
    expect(await weeks(user)).toHaveLength(2)
  })
})

describe('admin AI controls', () => {
  it('lets only admins read the overview and change the config', async () => {
    const admin = await t.createUser({ admin: true })
    const user = await eligibleUser()
    await reserve(user)
    const overview = await t.as(admin, () =>
      t.one<{
        admin_ai_overview: {
          today: { calls: number }
          config: { enabled: boolean }
        }
      }>('select public.admin_ai_overview()'),
    )
    expect(overview.admin_ai_overview.today.calls).toBe(1)
    expect(overview.admin_ai_overview.config.enabled).toBe(true)

    await expectError(
      t.as(user, () => t.query('select public.admin_ai_overview()')),
      /forbidden/,
    )
    await expectError(
      t.as(user, () =>
        t.query('select public.admin_set_ai_config(false, 1, 1, 1, 1, 1)'),
      ),
      /forbidden/,
    )
    await expectError(
      t.as(user, () =>
        t.query('select public.admin_set_ai_block($1, true)', [user]),
      ),
      /forbidden/,
    )
  })

  it('keeps blocked users in the overview, once, so they can be unblocked', async () => {
    const admin = await t.createUser({ admin: true })
    const idle = await eligibleUser()
    const active = await eligibleUser()
    await reserve(active)
    for (const id of [idle, active])
      await t.as(admin, () =>
        t.query('select public.admin_set_ai_block($1, true)', [id]),
      )
    const { users } = await t.as(admin, () =>
      t.one<{ users: { userId: string; calls: number; blocked: boolean }[] }>(
        "select public.admin_ai_overview() -> 'topUsers' as users",
      ),
    )
    expect(
      users.map(({ userId, calls, blocked }) => ({ userId, calls, blocked })),
    ).toEqual([
      { userId: active, calls: 1, blocked: true },
      { userId: idle, calls: 0, blocked: true },
    ])
  })

  it('clamps and audits config changes, and blocks users', async () => {
    const admin = await t.createUser({ admin: true })
    const user = await eligibleUser()
    await t.as(admin, () =>
      t.query(
        'select public.admin_set_ai_config(true, 999999, 999, 999, 99999, 9999999)',
      ),
    )
    const config = await t.one<{
      global_daily_calls: number
      user_hourly: number
      user_daily: number
    }>(
      'select global_daily_calls, user_hourly, user_daily from public.ai_config',
    )
    expect(config).toEqual({
      global_daily_calls: 2000,
      user_hourly: 20,
      user_daily: 50,
    })

    await t.as(admin, () =>
      t.query('select public.admin_set_ai_block($1, true)', [user]),
    )
    await expectError(reserve(user), /ai_not_eligible/)
    await t.as(admin, () =>
      t.query('select public.admin_set_ai_block($1, false)', [user]),
    )
    await reserve(user) // unblocked: eligible again
    const audit = await t.query<{ action: string }>(
      "select action from public.moderation_actions where action like 'ai_%' and admin_id = $1 order by created_at",
      [admin],
    )
    expect(audit.map((r) => r.action)).toEqual([
      'ai_config',
      'ai_block',
      'ai_unblock',
    ])
  })

  it('logs one alert when the global cap reaches 80%', async () => {
    const a = await eligibleUser()
    await t.query('delete from public.error_logs')
    await t.query('update public.ai_config set global_daily_calls = 5')
    for (let i = 0; i < 4; i += 1) await reserve(a, 'quick_add')
    const alerts = await t.query(
      "select 1 from public.error_logs where message = 'ai_budget_80_percent'",
    )
    expect(alerts).toHaveLength(1)
  })

  it('logs the alert even if a user wrote the same message before', async () => {
    const user = await eligibleUser()
    await t.query('delete from public.error_logs')
    await t.query('update public.ai_config set global_daily_calls = 1')
    await t.as(user, () =>
      t.query(
        `insert into public.error_logs (user_id, message, created_at)
         values ($1, 'ai_budget_80_percent', now() + interval '10 years')`,
        [user],
      ),
    )
    await reserve(user)
    expect(
      await t.query('select 1 from public.error_logs where user_id is null'),
    ).toHaveLength(1)
  })
})
