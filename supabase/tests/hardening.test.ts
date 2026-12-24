import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, expectError, type TestDb } from './support/db'

let t: TestDb

beforeAll(async () => {
  t = await createTestDb()
})

afterAll(async () => {
  await t.close()
})

const profile = (id: string) =>
  t.query<{ username: string; is_admin: boolean }>(
    'select username, is_admin from public.profiles where id = $1',
    [id],
  )

describe('profiles are only created and deleted by the server', () => {
  it('does not let a user recreate their profile as admin', async () => {
    const user = await t.createUser({ username: 'recreate' })
    await t.as(user, () =>
      t.query('delete from public.profiles where id = $1', [user]),
    )
    expect(await profile(user)).toEqual([
      { username: 'recreate', is_admin: false },
    ])

    // Even without a profile, the API cannot insert one.
    await t.query('delete from public.profiles where id = $1', [user])
    await expectError(
      t.as(user, () =>
        t.query(
          "insert into public.profiles (id, username, is_admin) values ($1, 'recreate', true)",
          [user],
        ),
      ),
      /row-level security/,
    )
  })

  it('still deletes the profile with the account', async () => {
    const user = await t.createUser()
    await t.query('delete from auth.users where id = $1', [user])
    expect(await profile(user)).toEqual([])
  })

  it('does not let a user change or delete others through a view', async () => {
    const victim = await t.createUser({ username: 'victim' })
    const attacker = await t.createUser()
    await expectError(
      t.as(attacker, () =>
        t.query(
          "update public.public_profiles set username = 'hacked' where id = $1",
          [victim],
        ),
      ),
      /permission denied/,
    )
    await expectError(
      t.as(attacker, () =>
        t.query('delete from public.public_profiles where id = $1', [victim]),
      ),
      /permission denied/,
    )
    expect(await profile(victim)).toEqual([
      { username: 'victim', is_admin: false },
    ])
    // Reading public profiles keeps working.
    expect(
      await t.as(attacker, () =>
        t.query('select username from public.public_profiles where id = $1', [
          victim,
        ]),
      ),
    ).toEqual([{ username: 'victim' }])
  })

  it('leaves every public view read-only for the API roles', async () => {
    const writable = await t.query(
      `select c.relname, r.role, p.privilege
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       cross join (values ('anon'), ('authenticated')) r(role)
       cross join (values ('INSERT'), ('UPDATE'), ('DELETE')) p(privilege)
       where n.nspname = 'public' and c.relkind = 'v'
         and has_table_privilege(r.role, c.oid, p.privilege)`,
    )
    expect(writable).toEqual([])
  })
})

describe('function permissions', () => {
  it('lets anonymous callers run only the helpers used by RLS', async () => {
    const functions = await t.query<{ proname: string }>(
      `select p.proname from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
       order by 1`,
    )
    expect(functions.map((row) => row.proname)).toEqual([
      'is_admin',
      'is_api_role',
    ])
  })

  it('does not expose new functions to anonymous callers', async () => {
    await t.query(
      'create function public.future_function() returns integer language sql as $$ select 1 $$',
    )
    await expectError(
      t.as(null, () => t.query('select public.future_function()')),
      /permission denied/,
    )
    await t.query('drop function public.future_function()')
  })

  it('keeps internal functions away from signed-in users', async () => {
    const victim = await t.createUser()
    const other = await t.createUser()
    for (const name of [
      'user_stats',
      'evaluate_achievements',
      'refresh_ritual_streak',
      'longest_full_day_run',
    ]) {
      await expectError(
        t.as(other, () => t.query(`select public.${name}($1)`, [victim])),
        /permission denied/,
      )
    }
    await t.as(other, () => t.query('select public.my_stats()'))
  })
})

describe('spam limits', () => {
  const OLD = "now() - interval '2 days'"

  it('counts posts sent with an old date', async () => {
    const user = await t.createUser()
    const post = () =>
      t.as(user, () =>
        t.query(
          `insert into public.posts (user_id, content, created_at) values ($1, 'x', ${OLD})`,
          [user],
        ),
      )
    for (let i = 0; i < 10; i++) await post()
    await expectError(post(), /rate_limited/)
  })

  it('counts comments sent with an old date', async () => {
    const user = await t.createUser()
    const { id } = await t.one<{ id: string }>(
      "insert into public.posts (user_id, content) values ($1, 'x') returning id",
      [user],
    )
    const comment = () =>
      t.as(user, () =>
        t.query(
          `insert into public.comments (post_id, user_id, content, created_at) values ($1, $2, 'x', ${OLD})`,
          [id, user],
        ),
      )
    for (let i = 0; i < 30; i++) await comment()
    await expectError(comment(), /rate_limited/)
  })

  const newPost = (user: string) =>
    t.as(user, () =>
      t.query("insert into public.posts (user_id, content) values ($1, 'x')", [
        user,
      ]),
    )

  it('still counts posts that were deleted', async () => {
    const user = await t.createUser()
    for (let i = 0; i < 10; i++) await newPost(user)
    await t.as(user, () =>
      t.query('delete from public.posts where user_id = $1', [user]),
    )
    await expectError(newPost(user), /rate_limited/)

    // The window moves on, and other users are not affected.
    await t.query(
      `update public.rate_limit_events set created_at = ${OLD} where user_id = $1`,
      [user],
    )
    await newPost(user)
    expect(
      await t.query(
        'select kind from public.rate_limit_events where user_id = $1',
        [user],
      ),
    ).toEqual([{ kind: 'posts' }])
  })

  it('counts every row of a bulk insert and rejects it whole', async () => {
    const user = await t.createUser()
    const bulk = (rows: number) =>
      t.as(user, () =>
        t.query(
          `insert into public.posts (user_id, content)
           select $1, 'x' from generate_series(1, $2::integer)`,
          [user, rows],
        ),
      )
    await expectError(bulk(11), /rate_limited/)
    expect(
      await t.query('select 1 from public.posts where user_id = $1', [user]),
    ).toEqual([])
    await bulk(10)
    await expectError(newPost(user), /rate_limited/)
  })

  it('counts follow and unfollow cycles, but not a repeated follow', async () => {
    const user = await t.createUser()
    const other = await t.createUser()
    const follow = () =>
      t.as(user, () =>
        t.query(
          `insert into public.follows (follower_id, following_id) values ($1, $2)
           on conflict (follower_id, following_id) do nothing`,
          [user, other],
        ),
      )
    for (let i = 0; i < 70; i++) await follow()
    const unfollow = () =>
      t.as(user, () =>
        t.query('delete from public.follows where follower_id = $1', [user]),
      )
    for (let i = 0; i < 59; i++) {
      await unfollow()
      await follow()
    }
    await unfollow()
    await expectError(follow(), /rate_limited/)
  })

  it('limits reports to different users', async () => {
    const user = await t.createUser()
    const report = async () => {
      const target = await t.createUser()
      await t.as(user, () =>
        t.query(
          `insert into public.reports (reporter_id, target_user_id, reason)
           values ($1, $2, 'spam')`,
          [user, target],
        ),
      )
    }
    for (let i = 0; i < 10; i++) await report()
    await expectError(report(), /rate_limited/)
  })

  it('purges old events of users who stopped writing', async () => {
    const gone = await t.createUser()
    await newPost(gone)
    await t.query(
      `update public.rate_limit_events set created_at = ${OLD} where user_id = $1`,
      [gone],
    )
    await newPost(await t.createUser())
    expect(
      await t.query(
        'select 1 from public.rate_limit_events where user_id = $1',
        [gone],
      ),
    ).toEqual([])
  })

  it('does not limit admins and does not count rejected rows', async () => {
    const admin = await t.createUser({ admin: true })
    for (let i = 0; i < 12; i++) await newPost(admin)

    const user = await t.createUser()
    const other = await t.createUser()
    await expectError(
      t.as(user, () =>
        t.query(
          "insert into public.posts (user_id, content) values ($1, 'x')",
          [other],
        ),
      ),
      /row-level security/,
    )
    expect(
      await t.query(
        'select 1 from public.rate_limit_events where user_id = any ($1)',
        [[admin, user, other]],
      ),
    ).toEqual([])
  })

  it('keeps the events out of reach of the API roles', async () => {
    const user = await t.createUser()
    for (const id of [user, null]) {
      await expectError(
        t.as(id, () => t.query('delete from public.rate_limit_events')),
        /permission denied/,
      )
    }
  })

  it('does not let anyone move the date of a post, but allows editing it', async () => {
    const user = await t.createUser()
    await t.as(user, () =>
      t.query("insert into public.posts (user_id, content) values ($1, 'x')", [
        user,
      ]),
    )
    const edited = await t.as(user, () =>
      t.one(
        `update public.posts set content = 'edited', created_at = ${OLD}
         where user_id = $1
         returning content, created_at > now() - interval '1 hour' as recent`,
        [user],
      ),
    )
    expect(edited).toEqual({ content: 'edited', recent: true })
  })
})

describe('suspended users', () => {
  it('cannot publish by editing an old post', async () => {
    const user = await t.createUser()
    await t.query(
      "insert into public.posts (user_id, content) values ($1, 'before')",
      [user],
    )
    const suspend = (until: string) =>
      t.query(
        `update public.profiles set suspended_until = ${until} where id = $1`,
        [user],
      )
    const edit = () =>
      t.as(user, () =>
        t.query(
          "update public.posts set content = 'after' where user_id = $1 returning content",
          [user],
        ),
      )

    await suspend("now() + interval '1 day'")
    await expectError(edit(), /row-level security/)
    // The suspension ends by itself.
    await suspend("now() - interval '1 minute'")
    expect(await edit()).toEqual([{ content: 'after' }])
  })

  it('does not stop an admin from editing posts', async () => {
    const user = await t.createUser()
    const admin = await t.createUser({ admin: true })
    await t.query(
      "insert into public.posts (user_id, content) values ($1, 'before')",
      [user],
    )
    expect(
      await t.as(admin, () =>
        t.query(
          "update public.posts set content = 'moderated' where user_id = $1 returning content",
          [user],
        ),
      ),
    ).toEqual([{ content: 'moderated' }])
  })
})

describe('imported history', () => {
  it.each([
    ['daily', 1],
    ['weekly', 7],
  ])(
    'does not count for %s streaks, bonuses or achievements',
    async (frequency, step) => {
      const user = await t.createUser()
      const logs = await t.query<{ date: string }>(
        `select (public.user_today($1) - n * $2::integer)::text as date
         from generate_series(1, 100) n`,
        [user, step],
      )
      await t.as(user, () =>
        t.query('select public.import_backup($1::jsonb)', [
          JSON.stringify({
            rituals: [
              { id: 'a', title: 'Forged', difficulty: 'novice', frequency },
            ],
            logs: logs.map(({ date }) => ({ ritualId: 'a', date })),
          }),
        ]),
      )
      const ritual = await t.one<{ id: string; essence_reward: number }>(
        'select id, essence_reward from public.rituals where user_id = $1',
        [user],
      )
      const { result } = await t.as(user, () =>
        t.one<{ result: Record<string, unknown> }>(
          'select public.complete_ritual($1) as result',
          [ritual.id],
        ),
      )
      expect(result).toMatchObject({
        success: true,
        streak: 1,
        essence_gained: ritual.essence_reward,
      })
      expect(
        await t.one(
          'select streak, best_streak from public.rituals where id = $1',
          [ritual.id],
        ),
      ).toEqual({ streak: 1, best_streak: 1 })
      expect(
        await t.query(
          `select achievement_id from public.user_achievements
           where user_id = $1 and achievement_id like 'ach-streak-%'`,
          [user],
        ),
      ).toEqual([])
    },
  )
})
