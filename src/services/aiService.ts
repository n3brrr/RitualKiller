import { supabase } from '@/lib/supabase'
import type { AiStatus } from '@/services/ai'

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

  async setConsent(enabled: boolean): Promise<void> {
    const { error } = await supabase.rpc('set_ai_consent', {
      p_enabled: enabled,
    })
    if (error) throw error
  },
}
