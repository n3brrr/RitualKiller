import { describe, expect, it } from 'vitest'
import type { Ritual, RitualLog } from '@/types'
import {
  buildDailySeries,
  buildDifficultySeries,
  buildWeekdaySeries,
  calculateCompletionRate,
  countOpportunities,
  buildCompletionIndex,
  isCompletedIn,
  filterLogsByDays,
  isRitualCompleted,
} from '../analytics'

const NOW = new Date(2026, 10, 13)

function ritual(overrides: Partial<Ritual> = {}): Ritual {
  return {
    id: 'r1',
    user_id: 'u1',
    title: 'Test',
    description: '',
    difficulty: 'novice',
    frequency: 'daily',
    streak: 0,
    bestStreak: 0,
    essenceReward: 10,
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function log(overrides: Partial<RitualLog> = {}): RitualLog {
  return {
    id: 'l1',
    ritualId: 'r1',
    user_id: 'u1',
    date: '2026-11-13',
    essence_gained: 10,
    protected: false,
    ...overrides,
  }
}

describe('analytics helpers', () => {
  it('filters logs by local day range', () => {
    const logs = [
      log({ id: 'l1', date: '2026-11-13' }),
      log({ id: 'l2', date: '2026-11-10' }),
      log({ id: 'l3', date: '2026-10-01' }),
    ]
    expect(filterLogsByDays(logs, 4, NOW).map((item) => item.id)).toEqual([
      'l1',
      'l2',
    ])
  })

  it('builds a dense daily series', () => {
    const series = buildDailySeries(
      [log({ date: '2026-11-13' }), log({ id: 'l2', date: '2026-11-13' })],
      2,
      NOW,
      'es',
    )
    expect(series).toHaveLength(2)
    expect(series[1]?.date).toBe('2026-11-13')
    expect(series[1]?.Completions).toBe(2)
    expect(series[0]?.Completions).toBe(0)
  })

  it('groups completions by difficulty', () => {
    const rituals = [
      ritual({ id: 'r1', difficulty: 'novice' }),
      ritual({ id: 'r2', difficulty: 'master' }),
    ]
    const series = buildDifficultySeries(
      rituals,
      [
        log({ id: 'l1', ritualId: 'r1' }),
        log({ id: 'l2', ritualId: 'r2' }),
        log({ id: 'l3', ritualId: 'r2' }),
      ],
      (difficulty) => difficulty.charAt(0).toUpperCase() + difficulty.slice(1),
    )
    expect(series).toEqual([
      { difficulty: 'novice', name: 'Novice', Completions: 1 },
      { difficulty: 'master', name: 'Master', Completions: 2 },
    ])
  })

  it('keeps the difficulty of a series with a single category', () => {
    const series = buildDifficultySeries(
      [ritual({ difficulty: 'master' })],
      [log()],
    )
    expect(series).toHaveLength(1)
    expect(series[0]?.difficulty).toBe('master')
  })

  it('starts the weekday series on monday', () => {
    // 2026-11-15 is a Sunday.
    const series = buildWeekdaySeries([log({ date: '2026-11-15' })], 'es')
    expect(series[0]?.name).toBe('Lun')
    expect(series[6]?.Completions).toBe(1)
    expect(series[0]?.Completions).toBe(0)
  })

  it('calculates a capped completion rate and guards empty input', () => {
    const rituals = [ritual(), ritual({ id: 'r2' })]
    const logs = [log(), log({ id: 'l2' }), log({ id: 'l3' })]
    expect(calculateCompletionRate(rituals, logs, 2, NOW)).toBe(75)
    expect(calculateCompletionRate([], logs, 7, NOW)).toBe(0)
    expect(calculateCompletionRate(rituals, logs, 0, NOW)).toBe(0)
  })

  it('counts weekly rituals once per week and only since creation', () => {
    const weekly = ritual({ frequency: 'weekly' })
    // 2026-11-13 is a Friday: the last 7 days touch two Monday-based weeks.
    expect(countOpportunities([weekly], 7, NOW)).toBe(2)
    const fresh = ritual({
      created_at: new Date(2026, 10, 12, 9).toISOString(),
    })
    expect(countOpportunities([fresh], 30, NOW)).toBe(2)
    expect(calculateCompletionRate([weekly], [log()], 7, NOW)).toBe(50)
  })

  it('detects daily completion only for the same day', () => {
    const daily = ritual({ frequency: 'daily' })
    expect(isRitualCompleted(daily, [log({ date: '2026-11-13' })], NOW)).toBe(
      true,
    )
    expect(isRitualCompleted(daily, [log({ date: '2026-11-12' })], NOW)).toBe(
      false,
    )
  })

  it('detects weekly completion within the same Monday-based week', () => {
    const weekly = ritual({ frequency: 'weekly' })
    expect(isRitualCompleted(weekly, [log({ date: '2026-11-09' })], NOW)).toBe(
      true,
    )
    expect(isRitualCompleted(weekly, [log({ date: '2026-11-08' })], NOW)).toBe(
      false,
    )
  })

  it('answers completion checks from an index', () => {
    const index = buildCompletionIndex([
      log({ date: '2026-11-13' }),
      log({ id: 'l2', ritualId: 'r2', date: '2026-11-10' }),
    ])
    expect(isCompletedIn(index, ritual(), NOW)).toBe(true)
    expect(
      isCompletedIn(index, ritual({ id: 'r2', frequency: 'weekly' }), NOW),
    ).toBe(true)
    expect(isCompletedIn(index, ritual({ id: 'r2' }), NOW)).toBe(false)
    expect(isCompletedIn(index, ritual({ id: 'missing' }), NOW)).toBe(false)
  })
})
