import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fitTitles,
  MAX_SUGGESTIONS,
  sanitizeCoach,
  sanitizeGoalPlan,
  sanitizeQuickAdd,
  normalizeGoal,
  parseSuggestionsText,
  sanitizeSuggestions,
} from '../sanitize'
import { disabledProvider, getAiProvider, AiUnavailableError } from '..'

describe('AI suggestion sanitizing', () => {
  it('keeps valid items, trims values and defaults unknown difficulty', () => {
    expect(
      sanitizeSuggestions([
        {
          title: '  Dawn run  ',
          description: 'Run before sunrise',
          difficulty: 'adept',
        },
        { title: '', description: 'invalid', difficulty: 'master' },
        { title: 'Void', description: 42, difficulty: 'impossible' },
        null,
      ]),
    ).toEqual([
      {
        title: 'Dawn run',
        description: 'Run before sunrise',
        difficulty: 'adept',
      },
      { title: 'Void', description: '', difficulty: 'novice' },
    ])
  })

  it('accepts the { rituals: [...] } shape and caps the list', () => {
    const rituals = Array.from({ length: 10 }, (_, index) => ({
      title: `R${index}`,
    }))
    expect(sanitizeSuggestions({ rituals })).toHaveLength(MAX_SUGGESTIONS)
  })

  it('clamps lengths to the database limits', () => {
    const [item] = sanitizeSuggestions([
      { title: 'x'.repeat(300), description: 'y'.repeat(900) },
    ])
    expect(item?.title).toHaveLength(100)
    expect(item?.description).toHaveLength(500)
  })

  it('extracts JSON from prose and survives malformed output', () => {
    expect(parseSuggestionsText('Sure: [{"title":"Read"}] enjoy')).toEqual([
      { title: 'Read', description: '', difficulty: 'novice' },
    ])
    expect(parseSuggestionsText('no json here')).toEqual([])
    expect(parseSuggestionsText('[{broken')).toEqual([])
  })

  it('normalises the goal', () => {
    expect(normalizeGoal('  learn   piano \n daily ')).toBe('learn piano daily')
    expect(normalizeGoal('a'.repeat(300))).toHaveLength(200)
  })
})

describe('AI provider selection', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('is disabled unless the feature flag is on', async () => {
    vi.stubEnv('VITE_AI_ENABLED', 'false')
    expect(getAiProvider()).toBe(disabledProvider)
    expect(disabledProvider.available).toBe(false)
    await expect(
      disabledProvider.suggestRituals({ goal: 'x', locale: 'es' }),
    ).rejects.toBeInstanceOf(AiUnavailableError)
  })
})

describe('new AI feature sanitizers', () => {
  it('quick add: clamps, downgrades master and rejects empty titles', () => {
    expect(
      sanitizeQuickAdd({
        title: ' Leer ',
        difficulty: 'master',
        frequency: 'weekly',
      }),
    ).toEqual({
      title: 'Leer',
      description: '',
      difficulty: 'adept',
      frequency: 'weekly',
    })
    expect(
      sanitizeQuickAdd({ title: 'Leer', difficulty: 'master' }, true)
        ?.difficulty,
    ).toBe('master')
    expect(sanitizeQuickAdd({ title: '  ' })).toBeNull()
    expect(sanitizeQuickAdd([])).toBeNull()
    expect(sanitizeQuickAdd(null)).toBeNull()
  })

  it('goal plan: clamps numbers and caps rituals', () => {
    const plan = sanitizeGoalPlan({
      title: 'Meta',
      targetValue: 100000,
      days: 1,
      rituals: Array.from({ length: 6 }, (_, i) => ({
        title: `R${i}`,
        difficulty: 'master',
      })),
    })
    expect(plan).toMatchObject({ targetValue: 365, days: 7 })
    expect(plan?.rituals).toHaveLength(3)
    expect(plan?.rituals[0]?.difficulty).toBe('adept')
    expect(sanitizeGoalPlan({ title: 'Meta', rituals: [] })).toBeNull()
    expect(
      sanitizeGoalPlan({ title: 'M', rituals: [{ title: 'a' }] }),
    ).toBeNull()
  })

  it('coach: needs a summary and keeps a ritual id only', () => {
    expect(
      sanitizeCoach({ summary: 's', focusRitualId: 'r1' })?.focusRitualId,
    ).toBe('r1')
    expect(
      sanitizeCoach({ summary: 's', focusRitualId: 3 })?.focusRitualId,
    ).toBeNull()
    expect(sanitizeCoach({ win: 'x' })).toBeNull()
  })
})

describe('fitTitles', () => {
  it('keeps a request with many long titles under the server limit', () => {
    const titles = Array.from({ length: 50 }, () => 'ñ'.repeat(100))
    const body = JSON.stringify({
      feature: 'suggest_rituals',
      locale: 'es',
      goal: '目'.repeat(200),
      existingTitles: fitTitles(titles),
      allowMaster: false,
    })
    expect(fitTitles(titles).length).toBeGreaterThan(10)
    expect(new TextEncoder().encode(body).length).toBeLessThanOrEqual(4096)
  })

  it('keeps every title when they are short', () => {
    const titles = Array.from({ length: 50 }, (_, i) => `r${i}`)
    expect(fitTitles(titles)).toEqual(titles)
  })
})
