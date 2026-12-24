import { beforeEach, describe, expect, it, vi } from 'vitest'

const invoke = vi.fn()
vi.mock('@/lib/supabase', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } },
}))

import { AppError } from '@/lib/errors'
import { edgeFunctionProvider, toAiError } from '..'

const httpError = (body: unknown, status: number) => ({
  name: 'FunctionsHttpError',
  message: 'Edge Function returned a non-2xx status code',
  context: new Response(JSON.stringify(body), { status }),
})

beforeEach(() => invoke.mockReset())

describe('edgeFunctionProvider.suggestRituals', () => {
  it('calls ai-assist with a whitelisted body and sanitises the answer', async () => {
    invoke.mockResolvedValue({
      data: {
        data: [
          { title: ' Leer ', description: 'x', difficulty: 'master', extra: 1 },
          { title: '' },
        ],
      },
      error: null,
    })
    const result = await edgeFunctionProvider.suggestRituals({
      goal: '  dormir   mejor ',
      locale: 'es',
      existingTitles: Array.from({ length: 60 }, (_, i) => `r${i}`),
    })
    expect(result).toEqual([
      { title: 'Leer', description: 'x', difficulty: 'master' },
    ])
    const [name, options] = invoke.mock.calls[0] as [
      string,
      { body: Record<string, unknown> & { existingTitles: string[] } },
    ]
    expect(name).toBe('ai-assist')
    expect(options.body).toMatchObject({
      feature: 'suggest_rituals',
      locale: 'es',
      goal: 'dormir mejor',
      allowMaster: false,
    })
    expect(options.body.existingTitles).toHaveLength(50)
  })

  it('does not call the server for an empty goal', async () => {
    expect(
      await edgeFunctionProvider.suggestRituals({ goal: '   ', locale: 'en' }),
    ).toEqual([])
    expect(invoke).not.toHaveBeenCalled()
  })

  it.each([
    ['quota_exceeded', 429, 'ai.errorQuota'],
    ['ai_disabled', 503, 'ai.errorDisabled'],
    ['ai_budget_exhausted', 429, 'ai.errorBudget'],
    ['ai_not_eligible', 403, 'ai.errorNotEligible'],
    ['ai_unavailable', 502, 'ai.errorUnavailable'],
    ['something_else', 500, 'ai.errorUnavailable'],
  ])('maps the server error %s', async (code, status, key) => {
    invoke.mockResolvedValue({
      data: null,
      error: httpError({ error: code }, status),
    })
    const error = await edgeFunctionProvider
      .suggestRituals({ goal: 'x', locale: 'es' })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).key).toBe(key)
  })
})

describe('toAiError', () => {
  it('handles a non-JSON error body and unknown errors', async () => {
    const html = {
      context: new Response('<html>', { status: 502 }),
    }
    expect(((await toAiError(html)) as AppError).key).toBe(
      'ai.errorUnavailable',
    )
    const network = new TypeError('Failed to fetch')
    expect(await toAiError(network)).toBe(network)
  })
})
