import { supabase } from '@/lib/supabase'
import { sanitizeCoach } from '@/services/ai/sanitize'
import type { AiStatus, CoachReport } from '@/services/ai'

interface StatusRow {
  enabled?: boolean
  consent?: boolean
  eligible?: boolean
  reason?: string | null
  daily_limit?: number
  daily_remaining?: number
  features?: Record<string, { limit: number; remaining: number }>
}

export function mapAiStatus(row: StatusRow | null): AiStatus {
  return {
    enabled: row?.enabled === true,
    consent: row?.consent === true,
    eligible: row?.eligible === true,
    reason: row?.reason ?? null,
    dailyLimit: Math.max(0, row?.daily_limit ?? 0),
    dailyRemaining: Math.max(0, row?.daily_remaining ?? 0),
    features: row?.features ?? {},
  }
}

export const aiService = {
  async getStatus(): Promise<AiStatus> {
    const { data, error } = await supabase.rpc('ai_status')
    if (error) throw error
    return mapAiStatus(data as StatusRow | null)
  },

  /** The report stored for the current week, if the coach already ran. */
  async getCoachReport(): Promise<CoachReport | null> {
    const { data: week, error: weekError } = await supabase.rpc('ai_coach_week')
    if (weekError) throw weekError
    const { data, error } = await supabase
      .from('ai_coach_reports')
      .select('content')
      .eq('week_start', week as string)
      .eq('feature', 'weekly_coach')
      .maybeSingle()
    if (error) throw error
    return sanitizeCoach((data as { content?: unknown } | null)?.content)
  },

  async setConsent(enabled: boolean): Promise<void> {
    const { error } = await supabase.rpc('set_ai_consent', {
      p_enabled: enabled,
    })
    if (error) throw error
  },
}
