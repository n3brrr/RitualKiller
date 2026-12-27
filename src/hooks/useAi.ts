import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/useAuth'
import { useI18n } from '@/i18n'
import { getAiProvider, isAiEnabled } from '@/services/ai'
import type {
  GoalPlanInput,
  QuickAddInput,
  SuggestRitualsInput,
} from '@/services/ai'
import { aiService } from '@/services/aiService'

/** Availability, consent and remaining quota of the signed-in user. */
export function useAiStatus() {
  const { user } = useAuth()
  const userId = user?.id
  return useQuery({
    queryKey: ['ai-status', userId],
    queryFn: () => aiService.getStatus(),
    // The demo account cannot use the AI, so its controls stay hidden.
    enabled: Boolean(userId) && isAiEnabled() && !user?.isDemo,
    staleTime: 60_000,
  })
}

export function useAiConsent() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (enabled: boolean) => aiService.setConsent(enabled),
    onSuccess: (_data, enabled) => {
      // The server deletes the stored report when the consent is withdrawn.
      if (!enabled) queryClient.setQueryData(['ai-coach', user?.id], null)
      return queryClient.invalidateQueries({
        queryKey: ['ai-status', user?.id],
      })
    },
  })
}

export function useSuggestRituals() {
  const { user } = useAuth()
  const { locale } = useI18n()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: Omit<SuggestRitualsInput, 'locale'>) =>
      getAiProvider().suggestRituals({ ...input, locale }),
    // The quota changes after every call, successful or not.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ['ai-status', user?.id] }),
  })
}

/** Both quota-spending mutations refresh the remaining count afterwards. */
function useQuotaRefresh() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return () =>
    queryClient.invalidateQueries({ queryKey: ['ai-status', user?.id] })
}

export function useQuickAdd() {
  const { locale } = useI18n()
  const refresh = useQuotaRefresh()
  return useMutation({
    mutationFn: (input: Omit<QuickAddInput, 'locale'>) =>
      getAiProvider().quickAdd({ ...input, locale }),
    onSettled: refresh,
  })
}

export function usePlanGoal() {
  const { locale } = useI18n()
  const refresh = useQuotaRefresh()
  return useMutation({
    mutationFn: (input: Omit<GoalPlanInput, 'locale'>) =>
      getAiProvider().planGoal({ ...input, locale }),
    onSettled: refresh,
  })
}

/** The coach report of this week (cached on the server, free to read). */
export function useCoachReport() {
  const { user } = useAuth()
  const { locale } = useI18n()
  const queryClient = useQueryClient()
  const refresh = useQuotaRefresh()
  const query = useQuery({
    queryKey: ['ai-coach', user?.id],
    queryFn: () => aiService.getCoachReport(),
    enabled: Boolean(user?.id) && isAiEnabled(),
  })
  const generate = useMutation({
    mutationFn: () => getAiProvider().weeklyCoach(locale),
    onSuccess: (report) =>
      queryClient.setQueryData(['ai-coach', user?.id], report),
    onSettled: refresh,
  })
  return { report: query.data ?? null, isLoading: query.isLoading, generate }
}
