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
  readonly status?: number
  readonly usage?: Omit<GeminiResult, 'text'>

  constructor(
    message: string,
    status?: number,
    /** Set when the model answered, so its tokens can be recorded. */
    usage?: Omit<GeminiResult, 'text'>,
  ) {
    super(message)
    this.name = 'GeminiError'
    this.status = status
    this.usage = usage
  }
}

/**
 * Reasons that point at the text of the user: another model would refuse it too.
 * RECITATION is not here, because it depends on what the model wrote.
 */
const BLOCKED_REASONS = ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII']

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
  /** Runs before every request to Google, including the fallbacks. */
  onAttempt?: () => void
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
      options.onAttempt?.()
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
        promptFeedback?: { blockReason?: unknown }
        candidates?: {
          finishReason?: unknown
          content?: { parts?: { text?: unknown }[] }
        }[]
        usageMetadata?: {
          promptTokenCount?: unknown
          candidatesTokenCount?: unknown
          thoughtsTokenCount?: unknown
        }
      }
      const count = (value: unknown) =>
        typeof value === 'number' && Number.isFinite(value) && value > 0
          ? Math.floor(value)
          : 0
      const usage = {
        model,
        tokensIn: count(payload.usageMetadata?.promptTokenCount),
        // Reasoning tokens are billed and limited as output.
        tokensOut:
          count(payload.usageMetadata?.candidatesTokenCount) +
          count(payload.usageMetadata?.thoughtsTokenCount),
      }
      const candidate = payload.candidates?.[0]
      if (
        payload.promptFeedback?.blockReason ||
        BLOCKED_REASONS.includes(String(candidate?.finishReason))
      )
        throw new GeminiError('blocked', 200, usage)
      const text = candidate?.content?.parts?.[0]?.text
      if (typeof text !== 'string' || !text) {
        lastStatus = 200
        continue
      }
      return { text, ...usage }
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
