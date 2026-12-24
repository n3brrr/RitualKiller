// Request pipeline of `ai-assist`: method, auth, size, validation, atomic quota
// reservation, model call and sanitising. Dependencies are injected so every
// barrier is unit-tested (`pnpm test:functions`) without Deno or the network.
import { FEATURES } from './aiSchemas.ts'
import { GeminiError, type GeminiResult } from './gemini.ts'
import type { GeminiRequest, RitualRef } from './aiSchemas.ts'

export const MAX_BODY_BYTES = 4096

export interface AiGuardDeps {
  /** Allowed browser origin. Mandatory: there is no wildcard fallback. */
  allowedOrigin: string | undefined
  /** Resolves the user id from the bearer token, or null. */
  authenticate(request: Request): Promise<string | null>
  /** Calls `ai_reserve`; rejects with an Error whose message is the SQL code. */
  reserve(userId: string, feature: string): Promise<number>
  /** Calls `ai_complete`. Must never throw. */
  complete(
    usageId: number,
    status: 'ok' | 'failed',
    result: { model: string; tokensIn: number; tokensOut: number },
    latencyMs: number,
  ): Promise<void>
  generate(request: GeminiRequest): Promise<GeminiResult>
  /**
   * Only for features with `context`: numbers computed by the database, the
   * report already stored for the current period (if any) and the rituals behind
   * those numbers, which are used after the model answers and never sent to it.
   */
  loadContext(
    userId: string,
    feature: string,
  ): Promise<{
    period: string
    cached: unknown
    context: unknown
    rituals: RitualRef[]
  }>
  /** Stores the report of the period. Must never throw. */
  store(
    userId: string,
    feature: string,
    period: string,
    data: unknown,
  ): Promise<void>
  now?: () => number
}

const RESERVE_ERRORS: Record<string, [string, number]> = {
  ai_disabled: ['ai_disabled', 503],
  ai_not_eligible: ['ai_not_eligible', 403],
  quota_exceeded: ['quota_exceeded', 429],
  ai_budget_exhausted: ['ai_budget_exhausted', 429],
}

function reply(
  origin: string | undefined,
  body: unknown,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': origin ?? 'null',
      'Access-Control-Allow-Headers':
        'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      Vary: 'Origin',
    },
  })
}

export async function handleAiRequest(
  request: Request,
  deps: AiGuardDeps,
): Promise<Response> {
  const origin = deps.allowedOrigin
  if (!origin) return reply(origin, { error: 'misconfigured' }, 500)
  if (request.method === 'OPTIONS') return reply(origin, 'ok')
  if (request.method !== 'POST')
    return reply(origin, { error: 'method_not_allowed' }, 405)

  const userId = await deps.authenticate(request)
  if (!userId) return reply(origin, { error: 'unauthorized' }, 401)

  if (!request.headers.get('content-type')?.includes('application/json'))
    return reply(origin, { error: 'invalid_request' }, 415)
  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > MAX_BODY_BYTES)
    return reply(origin, { error: 'payload_too_large' }, 413)
  const raw = await request.text()
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES)
    return reply(origin, { error: 'payload_too_large' }, 413)

  let body: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      throw new Error('not an object')
    body = parsed as Record<string, unknown>
  } catch {
    return reply(origin, { error: 'invalid_request' }, 400)
  }

  const feature = body.feature
  const spec =
    typeof feature === 'string' && Object.hasOwn(FEATURES, feature)
      ? FEATURES[feature]
      : undefined
  if (!spec || typeof feature !== 'string')
    return reply(origin, { error: 'invalid_request' }, 400)
  const unknownKey = Object.keys(body).some(
    (key) => key !== 'feature' && !spec.keys.includes(key),
  )
  let input = unknownKey ? null : spec.parse(body)
  if (input === null) return reply(origin, { error: 'invalid_request' }, 400)

  // Periodic features (weekly coach): an existing report costs nothing and is
  // returned without reserving quota or calling the model.
  let period = ''
  let rituals: RitualRef[] = []
  if (spec.context) {
    try {
      const loaded = await deps.loadContext(userId, feature)
      if (loaded.cached)
        return reply(origin, { data: loaded.cached, cached: true })
      if (spec.hasData && !spec.hasData(loaded.context))
        return reply(origin, { error: 'no_data' }, 422)
      period = loaded.period
      rituals = loaded.rituals
      input = { ...input, context: loaded.context }
    } catch {
      console.error('ai_context_failed')
      return reply(origin, { error: 'internal' }, 500)
    }
  }

  // Reserve BEFORE calling the model: a rejected reservation never reaches Google.
  let usageId: number
  try {
    usageId = await deps.reserve(userId, feature)
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    const code = Object.keys(RESERVE_ERRORS).find((key) =>
      message.includes(key),
    )
    if (code) {
      const [name, status] = RESERVE_ERRORS[code]
      return reply(origin, { error: name }, status)
    }
    console.error('ai_reserve_failed')
    return reply(origin, { error: 'internal' }, 500)
  }

  const now = deps.now ?? Date.now
  const started = now()
  let completed = false
  const close = async (
    status: 'ok' | 'failed',
    result: { model: string; tokensIn: number; tokensOut: number },
  ) => {
    if (completed) return
    completed = true
    await deps.complete(usageId, status, result, now() - started)
  }

  try {
    const result = await deps.generate(spec.build(input))
    let data: unknown = null
    try {
      data = spec.sanitize(JSON.parse(result.text), input)
    } catch {
      data = null
    }
    const useful = data !== null && spec.isUseful(data)
    // The call happened (and used the free quota), so it counts as ok. The
    // exception is a periodic report: an unusable answer must not spend the only
    // attempt of the day. Repeated failures have their own hourly cap.
    await close(useful || !spec.context ? 'ok' : 'failed', {
      model: result.model,
      tokensIn: result.tokensIn,
      tokensOut: result.tokensOut,
    })
    if (!useful) return reply(origin, { error: 'ai_unavailable' }, 502)
    if (spec.context) {
      if (spec.finish) data = spec.finish(data, rituals)
      await deps.store(userId, feature, period, data)
    }
    return reply(origin, { data })
  } catch (error) {
    if (error instanceof GeminiError && error.message === 'blocked') {
      // The user's text was refused: it spends their quota, or sending refused
      // texts would be free. A periodic report has no text from the user.
      await close(
        spec.context ? 'failed' : 'ok',
        error.usage ?? { model: '', tokensIn: 0, tokensOut: 0 },
      )
      return reply(origin, { error: 'ai_blocked' }, 422)
    }
    await close('failed', { model: '', tokensIn: 0, tokensOut: 0 })
    console.error(
      'ai_generate_failed',
      error instanceof GeminiError ? error.message : 'unexpected',
    )
    return reply(origin, { error: 'ai_unavailable' }, 502)
  } finally {
    // Safety net: never leave a reservation open.
    await close('failed', { model: '', tokensIn: 0, tokensOut: 0 })
  }
}
