// Minimal Gemini `generateContent` client with a model fallback chain.
// Pure TypeScript with injected `fetch`, so it runs on Deno and in Vitest.
//
// Only free-tier models are meant to be listed in GEMINI_MODELS. A model that
// answers 429 (quota), 404, 5xx or times out is skipped and the next one is
// tried, up to MAX_ATTEMPTS per request. The API key travels in a header, never
// in the URL, and is never logged.
import type { GeminiRequest } from './aiSchemas.ts'

export const GEMINI_BASE_URL =
  'https://generativelanguage.googleapis.com/v1beta/models'
export const MAX_ATTEMPTS = 3
export const ATTEMPT_TIMEOUT_MS = 8_000
const MODEL_PATTERN = /^[a-z0-9][a-z0-9.-]{1,63}$/

export interface GeminiResult {
  text: string
  model: string
  tokensIn: number
  tokensOut: number
}

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'GeminiError'
  }
}

/** Parses the GEMINI_MODELS secret ("a,b,c") keeping only safe identifiers. */
export function parseModels(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((model) => model.trim())
    .filter(
      (model, index, all) =>
        MODEL_PATTERN.test(model) && all.indexOf(model) === index,
    )
}

/** Statuses worth trying on the next model. */
function isRetryable(status: number): boolean {
  return status === 404 || status === 408 || status === 429 || status >= 500
}

export async function callGemini(options: {
  apiKey: string
  models: string[]
  request: GeminiRequest
  fetchImpl?: typeof fetch
  timeoutMs?: number
}): Promise<GeminiResult> {
  const { apiKey, request } = options
  const fetchImpl = options.fetchImpl ?? fetch
  const timeoutMs = options.timeoutMs ?? ATTEMPT_TIMEOUT_MS
  const models = options.models.slice(0, MAX_ATTEMPTS)
  if (!apiKey || models.length === 0) throw new GeminiError('not_configured')

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: request.systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: request.userText }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: request.responseSchema,
      maxOutputTokens: request.maxOutputTokens,
      temperature: 0.7,
    },
  })

  let lastStatus: number | undefined
  for (const model of models) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetchImpl(
        `${GEMINI_BASE_URL}/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body,
          signal: controller.signal,
        },
      )
      if (!response.ok) {
        lastStatus = response.status
        if (isRetryable(response.status)) continue
        throw new GeminiError('rejected', response.status)
      }
      const payload = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: unknown }[] } }[]
        usageMetadata?: {
          promptTokenCount?: unknown
          candidatesTokenCount?: unknown
        }
      }
      const text = payload.candidates?.[0]?.content?.parts?.[0]?.text
      if (typeof text !== 'string' || !text) {
        lastStatus = 200
        continue
      }
      const count = (value: unknown) =>
        typeof value === 'number' && Number.isFinite(value) && value > 0
          ? Math.floor(value)
          : 0
      return {
        text,
        model,
        tokensIn: count(payload.usageMetadata?.promptTokenCount),
        tokensOut: count(payload.usageMetadata?.candidatesTokenCount),
      }
    } catch (error) {
      if (error instanceof GeminiError) throw error
      // Network error or timeout: try the next model.
      lastStatus = undefined
    } finally {
      clearTimeout(timer)
    }
  }
  throw new GeminiError('unavailable', lastStatus)
}
