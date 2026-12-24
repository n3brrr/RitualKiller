import { describe, expect, it } from 'vitest'
import { mapAiOverview } from '../adminService'

describe('mapAiOverview', () => {
  it('maps the RPC and fails closed on an empty answer', () => {
    expect(mapAiOverview({}).config.enabled).toBe(false)
    expect(mapAiOverview({}).today).toEqual({ calls: 0, failed: 0, tokens: 0 })
    const mapped = mapAiOverview({
      config: { enabled: true, global_daily_calls: 300, user_daily: 10 },
      today: { calls: 2 },
    })
    expect(mapped.config).toMatchObject({
      enabled: true,
      globalDailyCalls: 300,
      userDaily: 10,
      userHourly: 0,
    })
    expect(mapped.today.calls).toBe(2)
  })
})
