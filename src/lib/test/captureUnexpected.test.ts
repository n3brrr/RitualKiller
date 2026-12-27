import { beforeEach, describe, expect, it, vi } from 'vitest'

const { insert } = vi.hoisted(() => ({
  insert: vi.fn(() => Promise.resolve({ error: null })),
}))
vi.mock('../supabase', () => ({
  supabase: {
    auth: {
      getSession: () =>
        Promise.resolve({ data: { session: { user: { id: 'u1' } } } }),
    },
    from: () => ({ insert }),
  },
}))

import { AppError } from '../errors'
import { captureUnexpected, resetReportingState } from '../observability'

describe('captureUnexpected', () => {
  beforeEach(() => {
    resetReportingState()
    insert.mockClear()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  it('records a broken database function without its details', async () => {
    captureUnexpected(
      {
        message: 'function public.x() does not exist',
        code: '42883',
        details: 'ana@example.com',
      },
      'query',
    )
    await vi.waitFor(() => expect(insert).toHaveBeenCalledOnce())
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'u1',
        message: 'function public.x() does not exist',
        context: { source: 'query' },
      }),
    )
    expect(JSON.stringify(insert.mock.calls)).not.toContain('ana@')
  })

  it('ignores errors the user already understands', async () => {
    captureUnexpected(new AppError('settings.invalidBackup'), 'mutation')
    captureUnexpected({ message: 'rate_limited', code: 'P0001' }, 'mutation')
    captureUnexpected(new TypeError('Failed to fetch'), 'query')
    // What supabase-js returns without a connection (Chrome and Safari).
    for (const message of ['Failed to fetch', 'Load failed'])
      captureUnexpected({ message: `TypeError: ${message}`, code: '' }, 'query')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(insert).not.toHaveBeenCalled()
  })
})
