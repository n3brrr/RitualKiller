import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/useAuth'
import { useI18n } from '@/i18n'
import { getAiProvider, isAiEnabled } from '@/services/ai'
import type { SuggestRitualsInput } from '@/services/ai'
import { aiService } from '@/services/aiService'

/** Availability, consent and remaining quota of the signed-in user. */
export function useAiStatus() {
  const { user } = useAuth()
  const userId = user?.id
  return useQuery({
    queryKey: ['ai-status', userId],
    queryFn: () => aiService.getStatus(),
    enabled: Boolean(userId) && isAiEnabled(),
    staleTime: 60_000,
  })
}

export function useAiConsent() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (enabled: boolean) => aiService.setConsent(enabled),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['ai-status', user?.id] }),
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
