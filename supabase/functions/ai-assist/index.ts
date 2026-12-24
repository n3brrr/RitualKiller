// Single server-side entry point for every AI feature of the Oracle section.
//
// The browser only calls this function. It authenticates the user, reserves
// quota atomically (ai_reserve, service_role only), calls Gemini free-tier
// models with a fallback chain and returns validated JSON. The Gemini key and
// the model list are Supabase secrets and never reach the client.
//
// Secrets: GEMINI_API_KEY, GEMINI_MODELS (comma separated), ALLOWED_ORIGIN.
import { getAdminClient, getCaller } from '../_shared/auth.ts'
import { handleAiRequest } from '../_shared/aiGuard.ts'
import { callGemini, parseModels } from '../_shared/gemini.ts'

Deno.serve((request) => {
  const admin = getAdminClient()
  const apiKey = Deno.env.get('GEMINI_API_KEY') ?? ''
  const models = parseModels(Deno.env.get('GEMINI_MODELS'))
  // Requests sent to Google for this call, fallbacks included.
  let attempts = 0

  return handleAiRequest(request, {
    allowedOrigin: Deno.env.get('ALLOWED_ORIGIN') || undefined,
    authenticate: async (req) => (await getCaller(req))?.user.id ?? null,
    async reserve(userId, feature) {
      const { data, error } = await admin.rpc('ai_reserve', {
        p_user: userId,
        p_feature: feature,
      })
      if (error) throw new Error(error.message)
      return data as number
    },
    async complete(usageId, status, result, latencyMs) {
      const { error } = await admin.rpc('ai_complete', {
        p_usage_id: usageId,
        p_status: status,
        p_model: result.model,
        p_tokens_in: result.tokensIn,
        p_tokens_out: result.tokensOut,
        p_latency_ms: latencyMs,
        p_attempts: attempts,
      })
      if (error) console.error('ai_complete_failed')
    },
    async loadContext(userId, feature) {
      const { data: period, error: periodError } =
        await admin.rpc('ai_coach_week')
      if (periodError || typeof period !== 'string') throw new Error('period')
      const { data: cached } = await admin
        .from('ai_coach_reports')
        .select('content')
        .eq('user_id', userId)
        .eq('week_start', period)
        .eq('feature', feature)
        .maybeSingle()
      if (cached?.content)
        return { period, cached: cached.content, context: null, rituals: [] }
      const { data: context, error } = await admin.rpc('ai_coach_context', {
        p_user: userId,
      })
      if (error) throw new Error('context')
      // Same order and limit as `n` in ai_coach_context.
      const { data: rituals, error: ritualsError } = await admin
        .from('rituals')
        .select('id, title')
        .eq('user_id', userId)
        .is('archived_at', null)
        .order('created_at')
        .order('id')
        .limit(10)
      if (ritualsError) throw new Error('rituals')
      return { period, cached: null, context, rituals: rituals ?? [] }
    },
    async store(userId, feature, period, data) {
      const { error } = await admin
        .from('ai_coach_reports')
        .upsert(
          { user_id: userId, week_start: period, feature, content: data },
          { onConflict: 'user_id,week_start,feature', ignoreDuplicates: true },
        )
      if (error) console.error('ai_store_failed')
    },
    generate: (geminiRequest) =>
      callGemini({
        apiKey,
        models,
        request: geminiRequest,
        onAttempt: () => {
          attempts += 1
        },
      }),
  })
})
