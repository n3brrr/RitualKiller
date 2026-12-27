import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestDb, expectError, type TestDb } from './support/db'

let t: TestDb
let admin: string

beforeAll(async () => {
  t = await createTestDb()
})
afterAll(async () => {
  await t.close()
})
beforeEach(async () => {
  await t.query('delete from public.error_logs')
  await t.query('delete from public.error_alerts')
  await t.query('delete from public.notifications')
  await t.query('update public.profiles set is_admin = false')
  admin = await t.createUser({ admin: true })
})

const clientError = (user: string, message: string) =>
  t.as(user, () =>
    t.query(
      'insert into public.error_logs (user_id, message) values ($1, $2)',
      [user, message],
    ),
  )
const serverError = (message: string) =>
  t.query('insert into public.error_logs (message) values ($1)', [message])
const alertsOf = (user: string) =>
  t.query<{ data: { fromServer: boolean }; message: string }>(
    "select data, message from public.notifications where user_id = $1 and type = 'error_alert'",
    [user],
  )
/** Moves every sent alert back in time. */
const age = (interval: string) =>
  t.query(
    `update public.error_alerts set last_alert_at = last_alert_at - interval '${interval}'`,
  )

describe('error alerts', () => {
  it('tell every admin, and only them, about a new error', async () => {
    const other = await t.createUser({ admin: true })
    const user = await t.createUser()
    await clientError(user, 'Boom')
    expect(await alertsOf(admin)).toHaveLength(1)
    expect(await alertsOf(other)).toHaveLength(1)
    expect(await alertsOf(user)).toEqual([])
  })

  it('group the same error, even when its ids and numbers change', async () => {
    const user = await t.createUser()
    await clientError(user, 'Row 1 of 11111111-1111-4111-8111-111111111111')
    await clientError(user, 'Row 27 of 2222222a-1111-4111-8111-11111111111b')
    expect(await alertsOf(admin)).toHaveLength(1)
    expect(await t.one('select occurrences from public.error_alerts')).toEqual({
      occurrences: 2,
    })
  })

  it('repeat after a day if the error is still there', async () => {
    const user = await t.createUser()
    await clientError(user, 'Boom')
    await age('23 hours')
    await clientError(user, 'Boom')
    expect(await alertsOf(admin)).toHaveLength(1)
    await age('2 hours')
    await clientError(user, 'Boom')
    expect(await alertsOf(admin)).toHaveLength(2)
  })

  it('cannot be silenced by a user who floods the log', async () => {
    const attacker = await t.createUser()
    for (const word of ['a', 'b', 'c', 'd', 'e', 'f'])
      await clientError(attacker, `fake ${word}`)
    expect(await alertsOf(admin)).toHaveLength(2)

    await clientError(await t.createUser(), 'real')
    expect(await alertsOf(admin)).toHaveLength(3)
  })

  it('cannot be silenced by writing a server message first', async () => {
    const attacker = await t.createUser()
    await clientError(attacker, 'ai_budget_80_percent')
    await serverError('ai_budget_80_percent')
    expect(
      (await alertsOf(admin)).filter((alert) => alert.data.fromServer),
    ).toHaveLength(1)
  })

  it('always send server errors, over the cap of client ones', async () => {
    for (let i = 0; i < 6; i += 1) {
      const user = await t.createUser()
      for (const word of ['x', 'y'])
        await clientError(user, `${word} ${String.fromCharCode(97 + i)}`)
    }
    expect(await alertsOf(admin)).toHaveLength(10)
    await serverError('cron failed')
    expect(await alertsOf(admin)).toHaveLength(11)
  })

  it('do not lose a server error that is only written once a day', async () => {
    await serverError('ai_budget_80_percent')
    await serverError('ai_budget_80_percent')
    expect(await alertsOf(admin)).toHaveLength(1)
    await age('19 hours')
    await serverError('ai_budget_80_percent')
    expect(await alertsOf(admin)).toHaveLength(2)
  })

  it('retry an alert that the cap dropped', async () => {
    const user = await t.createUser()
    for (const word of ['a', 'b', 'c']) await clientError(user, word)
    expect(await alertsOf(admin)).toHaveLength(2)
    await age('61 minutes')
    await clientError(user, 'c')
    expect(await alertsOf(admin)).toHaveLength(3)
  })

  it('do not copy the text of the error, which a user may have written', async () => {
    await clientError(await t.createUser(), 'visit evil.example')
    expect(JSON.stringify(await alertsOf(admin))).not.toContain('evil')
  })

  it('never lose the error when alerting fails', async () => {
    await t.query('alter table public.error_alerts rename to error_alerts_off')
    try {
      await clientError(await t.createUser(), 'Boom')
      await serverError('Boom')
    } finally {
      await t.query(
        'alter table public.error_alerts_off rename to error_alerts',
      )
    }
    expect(await t.query('select 1 from public.error_logs')).toHaveLength(2)
  })

  it('work without any admin', async () => {
    await t.query('update public.profiles set is_admin = false')
    await serverError('Boom')
    expect(await t.query('select 1 from public.error_logs')).toHaveLength(1)
  })
})

describe('error log limits', () => {
  it('stop one user at 60 errors an hour, whatever date they send', async () => {
    const user = await t.createUser()
    const insert = (count: number) =>
      t.as(user, () =>
        t.query(
          `insert into public.error_logs (user_id, message, created_at)
           select $1, 'e', now() - interval '1 year' from generate_series(1, $2::int)`,
          [user, count],
        ),
      )
    await insert(60)
    await expectError(insert(1), /rate_limited/)
    expect(
      await t.query(
        "select 1 from public.error_logs where created_at < now() - interval '1 day'",
      ),
    ).toEqual([])
  })

  it('keep the alert state out of reach of the API roles', async () => {
    const user = await t.createUser()
    for (const id of [user, admin, null])
      await expectError(
        t.as(id, () => t.query('select * from public.error_alerts')),
        /permission denied/,
      )
  })
})
