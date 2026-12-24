import { describe, expect, it, vi } from 'vitest'
import { callGemini, GeminiError, parseModels } from './gemini.ts'
import type { GeminiRequest } from './aiSchemas.ts'

const request: GeminiRequest = {
  systemInstruction: 'sys',
  userText: 'hello',
  responseSchema: { type: 'ARRAY' },
  maxOutputTokens: 100,
}

const ok = (text = '[]') =>
  new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text }] } }],
      usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 7 },
    }),
    { status: 200 },
  )

describe('parseModels', () => {
  it('keeps safe, unique identifiers in order', () => {
    expect(
      parseModels(' model-a , model-b,model-a,../evil,UPPER,a b,x'),
    ).toEqual(['model-a', 'model-b'])
    expect(parseModels(undefined)).toEqual([])
  })
})

describe('callGemini', () => {
  it('sends the key in a header, never in the URL, and reads usage', async () => {
    const fetchImpl = vi.fn(async () => ok('[1]'))
    const result = await callGemini({
      apiKey: 'SECRET',
      models: ['model-a'],
      request,
      fetchImpl,
    })
    expect(result).toEqual({
      text: '[1]',
      model: 'model-a',
      tokensIn: 12,
      tokensOut: 7,
    })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).not.toContain('SECRET')
    expect(url).toContain('/models/model-a:generateContent')
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'SECRET',
    )
    const sent = JSON.parse(init.body as string)
    expect(sent.generationConfig.maxOutputTokens).toBe(100)
    expect(sent.generationConfig.responseMimeType).toBe('application/json')
  })

  it('falls back to the next model on 429', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response('quota', { status: 429 }))
      .mockResolvedValueOnce(ok())
    const result = await callGemini({
      apiKey: 'k',
      models: ['model-a', 'model-b'],
      request,
      fetchImpl,
    })
    expect(result.model).toBe('model-b')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('falls back on a network error and on a timeout', async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('network'))
      .mockImplementationOnce(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            )
          }),
      )
      .mockResolvedValueOnce(ok())
    const result = await callGemini({
      apiKey: 'k',
      models: ['model-a', 'model-b', 'model-c'],
      request,
      fetchImpl,
      timeoutMs: 20,
    })
    expect(result.model).toBe('model-c')
  })

  it('throws unavailable when every model is exhausted', async () => {
    const fetchImpl = vi.fn(async () => new Response('x', { status: 429 }))
    await expect(
      callGemini({
        apiKey: 'k',
        models: ['model-a', 'model-b'],
        request,
        fetchImpl,
      }),
    ).rejects.toMatchObject({ message: 'unavailable', status: 429 })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('does not try other models on a rejected request (4xx)', async () => {
    const fetchImpl = vi.fn(async () => new Response('bad', { status: 400 }))
    await expect(
      callGemini({
        apiKey: 'k',
        models: ['model-a', 'model-b'],
        request,
        fetchImpl,
      }),
    ).rejects.toBeInstanceOf(GeminiError)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('makes at most three attempts', async () => {
    const fetchImpl = vi.fn(async () => new Response('x', { status: 503 }))
    await expect(
      callGemini({
        apiKey: 'k',
        models: ['a1', 'a2', 'a3', 'a4', 'a5'],
        request,
        fetchImpl,
      }),
    ).rejects.toThrow()
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })

  it.each([
    [{ promptFeedback: { blockReason: 'SAFETY' } }],
    [{ candidates: [{ finishReason: 'PROHIBITED_CONTENT' }] }],
  ])('does not try other models when the text is blocked', async (answer) => {
    const fetchImpl = vi.fn(async () =>
      Response.json({ ...answer, usageMetadata: { promptTokenCount: 9 } }),
    )
    await expect(
      callGemini({ apiKey: 'k', models: ['a1', 'a2'], request, fetchImpl }),
    ).rejects.toMatchObject({
      message: 'blocked',
      usage: { model: 'a1', tokensIn: 9, tokensOut: 0 },
    })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('tries the next model after an empty answer or a recitation', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(
        Response.json({ candidates: [{ finishReason: 'RECITATION' }] }),
      )
      .mockResolvedValueOnce(ok())
    const onAttempt = vi.fn()
    const result = await callGemini({
      apiKey: 'k',
      models: ['a1', 'a2', 'a3'],
      request,
      fetchImpl,
      onAttempt,
    })
    expect(result.model).toBe('a3')
    expect(onAttempt).toHaveBeenCalledTimes(3)
  })

  it('counts reasoning tokens as output', async () => {
    const result = await callGemini({
      apiKey: 'k',
      models: ['a1'],
      request,
      fetchImpl: vi.fn(async () =>
        Response.json({
          candidates: [{ content: { parts: [{ text: '[]' }] } }],
          usageMetadata: { candidatesTokenCount: 7, thoughtsTokenCount: 30 },
        }),
      ),
    })
    expect(result.tokensOut).toBe(37)
  })

  it('refuses to run without key or models', async () => {
    await expect(
      callGemini({ apiKey: '', models: ['a1'], request }),
    ).rejects.toThrow('not_configured')
    await expect(
      callGemini({ apiKey: 'k', models: [], request }),
    ).rejects.toThrow('not_configured')
  })
})
