import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, expectError, type TestDb } from './support/db'

let t: TestDb
let demo: string
let user: string
let admin: string

const createDemo = async () => {
  const id = await t.createUser()
  await t.query('update public.profiles set is_demo = true where id = $1', [id])
  return id
}
const asDemo = (sql: string, params: unknown[] = [demo]) =>
  t.as(demo, () => t.query(sql, params))
/** Supabase Auth acting for a user, for example in PUT /user. */
const asAuth = (sql: string, params: unknown[]) =>
  t.as(null, () => t.query(sql, params), 'supabase_auth_admin')
const reset = (id: string, timezone = 'Europe/Madrid', locale = 'es') =>
  t.as(id, () =>
    t.one<{ done: boolean }>(
      'select public.reset_demo_account($1, $2) as done',
      [timezone, locale],
    ),
  )
const expire = (id: string) =>
  t.query(
    "update public.demo_resets set reset_at = now() - interval '31 minutes' where user_id = $1",
    [id],
  )

beforeAll(async () => {
  t = await createTestDb()
  demo = await createDemo()
  user = await t.createUser()
  admin = await t.createUser({ admin: true })
})
afterAll(async () => {
  await t.close()
})

describe('demo flag', () => {
  it('cannot be set or removed through the API, not even by an admin', async () => {
    for (const id of [user, admin])
      await t.as(id, () =>
        t.query('update public.profiles set is_demo = true where id = $1', [
          user,
        ]),
      )
    for (const id of [demo, admin])
      await t.as(id, () =>
        t.query('update public.profiles set is_demo = false where id = $1', [
          demo,
        ]),
      )
    expect(
      await t.query('select id from public.profiles where is_demo'),
    ).toEqual([{ id: demo }])
  })

  it('is not compatible with being an admin', async () => {
    await expectError(
      t.query('update public.profiles set is_admin = true where id = $1', [
        demo,
      ]),
      /profiles_demo_is_not_admin/,
    )
  })
})

describe('demo credentials', () => {
  const changes = [
    "encrypted_password = 'x'",
    "email = 'thief@example.com'",
    "email_change = 'thief@example.com'",
    "phone = '600'",
    "phone_change = '600'",
    `raw_user_meta_data = '{"junk": 1}'`,
  ]

  it.each(changes)('cannot be changed: %s', async (change) => {
    await expectError(
      asAuth(`update auth.users set ${change} where id = $1`, [demo]),
      /demo_account/,
    )
    await asAuth(`update auth.users set ${change} where id = $1`, [user])
  })

  it('still allow signing in', async () => {
    await asAuth(
      'update auth.users set last_sign_in_at = now() where id = $1',
      [demo],
    )
  })

  it.each(['identities', 'mfa_factors', 'webauthn_credentials'])(
    'do not accept another way in: %s',
    async (table) => {
      const sql = `insert into auth.${table} (user_id) values ($1)`
      await expectError(asAuth(sql, [demo]), /demo_account/)
      await asAuth(sql, [user])
    },
  )

  it('survive a request to delete the account, others do not', async () => {
    const sql = 'delete from auth.users where id = $1'
    await expectError(
      t.as(null, () => t.query(sql, [demo]), 'supabase_auth_admin'),
      /demo_account/,
    )
    const gone = await t.createUser()
    await asAuth(sql, [gone])
    expect(
      await t.query('select 1 from public.profiles where id = $1', [gone]),
    ).toEqual([])
  })

  it('can be retired by the operator as supabase/README.md says', async () => {
    const old = await createDemo()
    await t.db.exec(`
      begin;
      update public.profiles set is_demo = false where id = '${old}';
      delete from auth.users where id = '${old}';
      commit;`)
    expect(
      await t.query('select 1 from public.profiles where id = $1', [old]),
    ).toEqual([])
  })
})

describe('what a demo visitor can do', () => {
  it('cannot rename the account or change its picture, but can change the language', async () => {
    for (const change of ["username = 'rude'", "avatar_url = 'https://x.y/z'"])
      await expectError(
        asDemo(`update public.profiles set ${change} where id = $1`),
        /demo_account/,
      )
    await asDemo("update public.profiles set locale = 'en' where id = $1")
  })

  it('cannot reach other people', async () => {
    const post = await t.as(user, () =>
      t.one<{ id: string }>(
        "insert into public.posts (user_id, content) values ($1, 'hi') returning id",
        [user],
      ),
    )
    const attempts: [string, unknown[]][] = [
      ["insert into public.posts (user_id, content) values ($1, 'x')", [demo]],
      [
        "insert into public.comments (user_id, post_id, content) values ($1, $2, 'x')",
        [demo, post.id],
      ],
      [
        'insert into public.post_likes (user_id, post_id) values ($1, $2)',
        [demo, post.id],
      ],
      [
        'insert into public.follows (follower_id, following_id) values ($1, $2)',
        [demo, user],
      ],
      [
        "insert into public.reports (reporter_id, post_id, reason) values ($1, $2, 'spam')",
        [demo, post.id],
      ],
      [
        "insert into public.error_logs (user_id, message) values ($1, 'x')",
        [demo],
      ],
    ]
    for (const [sql, params] of attempts)
      await expectError(asDemo(sql, params), /row-level security/)
    expect(await asDemo('select 1 from public.posts', [])).toHaveLength(1)

    await t.as(user, () =>
      t.query(
        'insert into public.post_likes (user_id, post_id) values ($1, $2)',
        [user, post.id],
      ),
    )
  })

  it('cannot use the AI, even with consent', async () => {
    await asDemo(
      'update public.user_settings set ai_consent_at = now() where user_id = $1',
    ).catch(() => undefined)
    expect(
      await t.one('select public.ai_ineligible_reason($1) as reason', [demo]),
    ).toEqual({ reason: 'suspended' })
  })

  it('cannot fill the database', async () => {
    const id = await createDemo()
    const insert = (count: number) =>
      t.as(id, () =>
        t.query(
          `insert into public.rituals (user_id, title, difficulty)
           select $1, 'r', 'novice' from generate_series(1, $2::int)`,
          [id, count],
        ),
      )
    await insert(50)
    await expectError(insert(1), /demo_limit/)
    const goals = (count: number) =>
      t.as(id, () =>
        t.query(
          "select public.save_goal(null, 'Meta', '', current_date + 5, 5, '{}') from generate_series(1, $1::int)",
          [count],
        ),
      )
    await goals(50)
    await expectError(goals(1), /demo_limit/)

    const { id: ritual } = await t.one<{ id: string }>(
      'select id from public.rituals where user_id = $1 limit 1',
      [id],
    )
    const logs = Array.from({ length: 1001 }, (_, day) => ({
      ritualId: ritual,
      date: new Date(Date.UTC(2020, 0, 1 + day)).toISOString().slice(0, 10),
    }))
    await expectError(
      t.as(id, () =>
        t.query('select public.import_backup($1)', [
          JSON.stringify({
            rituals: [
              {
                id: ritual,
                title: 'r',
                difficulty: 'novice',
                frequency: 'daily',
              },
            ],
            logs,
          }),
        ]),
      ),
      /demo_limit/,
    )
  }, 60_000)
})

describe('demo reset', () => {
  it('is only for the demo account', async () => {
    for (const id of [user, admin]) await expectError(reset(id), /demo_only/)
    await expectError(
      t.as(null, () =>
        t.query("select public.reset_demo_account('UTC', 'es')"),
      ),
      /permission denied/,
    )
  })

  it('replaces what a visitor left with the sample data', async () => {
    const id = await createDemo()
    await t.as(id, () =>
      t.query(
        "insert into public.rituals (user_id, title, difficulty) values ($1, 'rude text', 'novice')",
        [id],
      ),
    )
    await t.query(
      "insert into public.inventory (user_id, item_id, quantity) values ($1, 'binding_contract', 1)",
      [id],
    )
    expect(await reset(id)).toEqual({ done: true })

    const rituals = await t.as(id, () =>
      t.query<{ title: string; current_streak: number }>(
        'select title, current_streak from public.rituals_with_streak order by title',
      ),
    )
    expect(rituals).toEqual([
      { title: 'Hacer ejercicio', current_streak: 4 },
      { title: 'Leer 20 minutos', current_streak: 12 },
      { title: 'Planificar la semana', current_streak: 7 },
    ])
    const profile = await t.one<{ essence: number; lifetime_essence: number }>(
      'select essence, lifetime_essence from public.profiles where id = $1',
      [id],
    )
    const logs = await t.one<{ earned: number }>(
      'select sum(essence_gained)::int as earned from public.ritual_logs where user_id = $1',
      [id],
    )
    expect(profile).toEqual({
      essence: logs.earned,
      lifetime_essence: logs.earned,
    })
    const goal = await t.as(id, () =>
      t.one<{ progress: number }>(
        'select progress from public.goals_with_progress',
      ),
    )
    expect(goal.progress).toBeGreaterThan(30)
    for (const table of ['inventory', 'notifications'])
      expect(
        await t.query(`select 1 from public.${table} where user_id = $1`, [id]),
      ).toEqual([])
  })

  it('leaves today open, so the visitor can complete a ritual', async () => {
    const id = await createDemo()
    await reset(id, 'Pacific/Kiritimati')
    const { id: ritual } = await t.one<{ id: string }>(
      "select id from public.rituals where user_id = $1 and frequency = 'daily' limit 1",
      [id],
    )
    await t.as(id, () =>
      t.query(
        'select public.complete_ritual($1, public.user_today(auth.uid()))',
        [ritual],
      ),
    )
  })

  it('does not wipe the work of a visitor who arrived a moment ago', async () => {
    const id = await createDemo()
    await reset(id)
    await t.as(id, () =>
      t.query(
        "insert into public.rituals (user_id, title, difficulty) values ($1, 'mine', 'novice')",
        [id],
      ),
    )
    const count = () =>
      t.query('select 1 from public.rituals where user_id = $1', [id])
    expect(await reset(id)).toEqual({ done: false })
    expect(await count()).toHaveLength(4)
    await expire(id)
    expect(await reset(id, 'UTC', 'en')).toEqual({ done: true })
    expect(await count()).toHaveLength(3)
    expect(
      await t.query(
        "select 1 from public.rituals where user_id = $1 and title = 'Exercise'",
        [id],
      ),
    ).toHaveLength(1)
  })

  it('does not touch anybody else', async () => {
    await t.as(user, () =>
      t.query(
        "insert into public.rituals (user_id, title, difficulty) values ($1, 'keep', 'novice')",
        [user],
      ),
    )
    const id = await createDemo()
    await reset(id)
    expect(
      await t.query('select title from public.rituals where user_id = $1', [
        user,
      ]),
    ).toEqual([{ title: 'keep' }])
  })
})
