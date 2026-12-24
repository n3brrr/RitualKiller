import { describe, expect, it } from 'vitest'
import { mapAiStatus } from '../aiService'

describe('mapAiStatus', () => {
  it('maps the RPC row', () => {
    expect(
      mapAiStatus({
        enabled: true,
        consent: true,
        eligible: true,
        reason: null,
        daily_limit: 10,
        daily_remaining: 7,
        features: { suggest_rituals: { limit: 4, remaining: 3 } },
      }),
    ).toEqual({
      enabled: true,
      consent: true,
      eligible: true,
      reason: null,
      dailyLimit: 10,
      dailyRemaining: 7,
      features: { suggest_rituals: { limit: 4, remaining: 3 } },
    })
  })

  it('fails closed on an empty or missing answer', () => {
    expect(mapAiStatus(null)).toEqual({
      enabled: false,
      consent: false,
      eligible: false,
      reason: null,
      dailyLimit: 0,
      dailyRemaining: 0,
      features: {},
    })
  })
})
